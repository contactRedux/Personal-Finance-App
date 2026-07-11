import cron from 'node-cron';
import { prisma } from '../config/database';
import { PlaidService } from '../services/plaid.service';
import { EmailService } from '../services/email.service';
import { logger } from '../config/logger';

const plaidService = new PlaidService();
const emailService = new EmailService();

export function registerJobs(): void {
  // ── Sync Plaid accounts every 6 hours ────────────────────
  cron.schedule('0 */6 * * *', async () => {
    logger.info('Running Plaid sync job');
    const items = await prisma.plaidItem.findMany({ where: { status: 'GOOD' } });
    for (const item of items) {
      try {
        await plaidService.syncTransactions(item.id);
      } catch (err) {
        logger.error('Plaid sync failed', { itemId: item.id, error: (err as Error).message });
      }
    }
  });

  // ── Process recurring transactions daily ─────────────────
  cron.schedule('0 1 * * *', async () => {
    logger.info('Running recurring transactions job');
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const due = await prisma.recurringTransaction.findMany({
      where: { isActive: true, nextDueDate: { lte: today } },
    });

    for (const recurring of due) {
      try {
        await prisma.transaction.create({
          data: {
            userId: recurring.userId,
            accountId: recurring.accountId,
            categoryId: recurring.categoryId,
            amount: recurring.amount,
            currency: recurring.currency,
            date: today,
            name: recurring.name,
            type: recurring.type,
            isRecurring: true,
            recurringId: recurring.id,
          },
        });

        // Calculate next due date
        const next = new Date(recurring.nextDueDate);
        switch (recurring.frequency) {
          case 'DAILY':    next.setDate(next.getDate() + 1); break;
          case 'WEEKLY':   next.setDate(next.getDate() + 7); break;
          case 'BIWEEKLY': next.setDate(next.getDate() + 14); break;
          case 'MONTHLY':  next.setMonth(next.getMonth() + 1); break;
          case 'QUARTERLY':next.setMonth(next.getMonth() + 3); break;
          case 'YEARLY':   next.setFullYear(next.getFullYear() + 1); break;
        }

        await prisma.recurringTransaction.update({
          where: { id: recurring.id },
          data: { nextDueDate: next, lastRunDate: today },
        });
      } catch (err) {
        logger.error('Recurring tx failed', { id: recurring.id, error: (err as Error).message });
      }
    }
  });

  // ── Daily net worth snapshot ──────────────────────────────
  cron.schedule('0 2 * * *', async () => {
    logger.info('Running net worth snapshot job');
    const users = await prisma.user.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true },
    });

    for (const user of users) {
      const accounts = await prisma.account.findMany({
        where: { userId: user.id, isHidden: false },
        select: { type: true, balance: true },
      });

      const { assets, liabilities } = accounts.reduce(
        (acc, a) => {
          if (['CREDIT_CARD', 'LOAN', 'MORTGAGE'].includes(a.type)) {
            acc.liabilities += a.balance;
          } else {
            acc.assets += a.balance;
          }
          return acc;
        },
        { assets: 0, liabilities: 0 },
      );

      await prisma.netWorthSnapshot.create({
        data: { userId: user.id, assets, liabilities, netWorth: assets - liabilities },
      });
    }
  });

  // ── Budget alerts (check daily) ───────────────────────────
  cron.schedule('0 9 * * *', async () => {
    logger.info('Running budget alerts job');
    const budgets = await prisma.budget.findMany({
      where: { isActive: true },
      include: {
        items: { include: { category: true } },
        user: { select: { id: true, email: true } },
      },
    });

    for (const budget of budgets) {
      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);

      for (const item of budget.items) {
        const agg = await prisma.transaction.aggregate({
          where: {
            userId: budget.userId,
            categoryId: item.categoryId,
            type: 'DEBIT',
            date: { gte: monthStart },
          },
          _sum: { amount: true },
        });

        const spent = agg._sum.amount ?? 0;
        const ratio = spent / item.allocated;

        if (ratio >= 0.9) {
          await emailService.sendBudgetAlert(
            budget.user.email,
            item.category.name,
            spent,
            item.allocated,
          );
          await prisma.notification.create({
            data: {
              userId: budget.userId,
              type: 'BUDGET_ALERT',
              title: `Budget Alert: ${item.category.name}`,
              body: `You've used ${(ratio * 100).toFixed(0)}% of your ${item.category.name} budget.`,
            },
          });
        }
      }
    }
  });

  logger.info('Background jobs registered');
}
