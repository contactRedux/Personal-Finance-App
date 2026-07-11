import { prisma } from '../config/database';

export class AnalyticsService {
  async spendingByCategory(
    userId: string,
    startDate?: Date,
    endDate?: Date,
    accountId?: string,
  ) {
    const now = new Date();
    const start = startDate ?? new Date(now.getFullYear(), now.getMonth(), 1);
    const end = endDate ?? now;

    const transactions = await prisma.transaction.findMany({
      where: {
        userId,
        type: 'DEBIT',
        isHidden: false,
        date: { gte: start, lte: end },
        ...(accountId && { accountId }),
      },
      include: { category: { select: { id: true, name: true, icon: true, color: true } } },
    });

    const grouped: Record<string, { id: string; name: string; icon?: string | null; color?: string | null; total: number; count: number }> = {};
    for (const tx of transactions) {
      const key = tx.categoryId ?? 'uncategorized';
      if (!grouped[key]) {
        grouped[key] = {
          id: key,
          name: tx.category?.name ?? 'Uncategorized',
          icon: tx.category?.icon,
          color: tx.category?.color,
          total: 0,
          count: 0,
        };
      }
      grouped[key].total += tx.amount;
      grouped[key].count += 1;
    }

    const totalSpend = Object.values(grouped).reduce((s, g) => s + g.total, 0);
    const categories = Object.values(grouped)
      .sort((a, b) => b.total - a.total)
      .map((g) => ({ ...g, percentage: totalSpend > 0 ? (g.total / totalSpend) * 100 : 0 }));

    return { categories, totalSpend, period: { start, end } };
  }

  async incomeVsExpense(userId: string, months = 6) {
    const result = [];
    const now = new Date();

    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const start = new Date(d.getFullYear(), d.getMonth(), 1);
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);

      const [income, expense] = await Promise.all([
        prisma.transaction.aggregate({
          where: { userId, type: 'CREDIT', isHidden: false, date: { gte: start, lte: end } },
          _sum: { amount: true },
        }),
        prisma.transaction.aggregate({
          where: { userId, type: 'DEBIT', isHidden: false, date: { gte: start, lte: end } },
          _sum: { amount: true },
        }),
      ]);

      result.push({
        month: d.toISOString().slice(0, 7),
        income: income._sum.amount ?? 0,
        expense: expense._sum.amount ?? 0,
        net: (income._sum.amount ?? 0) - (expense._sum.amount ?? 0),
      });
    }

    return { data: result };
  }

  async netWorthTrend(userId: string, months = 12) {
    const snapshots = await prisma.netWorthSnapshot.findMany({
      where: { userId },
      orderBy: { date: 'asc' },
      take: months,
    });
    return { snapshots };
  }

  async cashFlow(userId: string, startDate?: Date, endDate?: Date) {
    const now = new Date();
    const start = startDate ?? new Date(now.getFullYear(), now.getMonth(), 1);
    const end = endDate ?? now;

    const [inflow, outflow] = await Promise.all([
      prisma.transaction.aggregate({
        where: { userId, type: 'CREDIT', isHidden: false, date: { gte: start, lte: end } },
        _sum: { amount: true },
        _count: true,
      }),
      prisma.transaction.aggregate({
        where: { userId, type: 'DEBIT', isHidden: false, date: { gte: start, lte: end } },
        _sum: { amount: true },
        _count: true,
      }),
    ]);

    return {
      inflow: inflow._sum.amount ?? 0,
      outflow: outflow._sum.amount ?? 0,
      net: (inflow._sum.amount ?? 0) - (outflow._sum.amount ?? 0),
      transactionCount: inflow._count + outflow._count,
      period: { start, end },
    };
  }

  async dashboardSummary(userId: string) {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [accounts, monthlyExpense, monthlyIncome, pendingBills, activeGoals, recentTxns] =
      await Promise.all([
        prisma.account.findMany({
          where: { userId, isHidden: false },
          select: { id: true, name: true, type: true, balance: true, currency: true },
        }),
        prisma.transaction.aggregate({
          where: { userId, type: 'DEBIT', isHidden: false, date: { gte: monthStart } },
          _sum: { amount: true },
        }),
        prisma.transaction.aggregate({
          where: { userId, type: 'CREDIT', isHidden: false, date: { gte: monthStart } },
          _sum: { amount: true },
        }),
        prisma.recurringTransaction.count({
          where: { userId, isActive: true, nextDueDate: { lte: new Date(Date.now() + 7 * 86400000) } },
        }),
        prisma.savingsGoal.findMany({
          where: { userId, status: 'IN_PROGRESS' },
          select: { id: true, name: true, targetAmount: true, currentAmount: true },
        }),
        prisma.transaction.findMany({
          where: { userId, isHidden: false },
          orderBy: { date: 'desc' },
          take: 5,
          include: { category: { select: { name: true, icon: true, color: true } }, account: { select: { name: true } } },
        }),
      ]);

    const netWorth = accounts.reduce((net, a) => {
      return ['CREDIT_CARD', 'LOAN', 'MORTGAGE'].includes(a.type)
        ? net - a.balance
        : net + a.balance;
    }, 0);

    return {
      netWorth,
      accounts,
      monthlyExpense: monthlyExpense._sum.amount ?? 0,
      monthlyIncome: monthlyIncome._sum.amount ?? 0,
      pendingBills,
      activeGoals,
      recentTransactions: recentTxns,
    };
  }

  async topMerchants(userId: string, startDate?: Date, endDate?: Date, limit = 10) {
    const now = new Date();
    const start = startDate ?? new Date(now.getFullYear(), now.getMonth(), 1);
    const end = endDate ?? now;

    const merchants = await prisma.transaction.groupBy({
      by: ['merchantName'],
      where: { userId, type: 'DEBIT', isHidden: false, date: { gte: start, lte: end }, merchantName: { not: null } },
      _sum: { amount: true },
      _count: true,
      orderBy: { _sum: { amount: 'desc' } },
      take: limit,
    });

    return { merchants };
  }

  async spendingTrend(userId: string, categoryId?: string, months = 6) {
    const result = [];
    const now = new Date();

    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const start = new Date(d.getFullYear(), d.getMonth(), 1);
      const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);

      const agg = await prisma.transaction.aggregate({
        where: {
          userId,
          type: 'DEBIT',
          isHidden: false,
          date: { gte: start, lte: end },
          ...(categoryId && { categoryId }),
        },
        _sum: { amount: true },
      });

      result.push({ month: d.toISOString().slice(0, 7), total: agg._sum.amount ?? 0 });
    }

    return { trend: result };
  }
}
