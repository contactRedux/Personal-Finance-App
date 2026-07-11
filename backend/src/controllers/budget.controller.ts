import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { prisma } from '../config/database';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/response';

export class BudgetController {
  async list(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const budgets = await prisma.budget.findMany({
        where: { userId: req.user!.id, isActive: true },
        include: { items: { include: { category: true } } },
      });
      sendSuccess(res, { budgets });
    } catch (err) {
      next(err);
    }
  }

  async create(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { name, period, startDate, endDate, items } = req.body;
      const budget = await prisma.budget.create({
        data: {
          name,
          period,
          startDate: new Date(startDate),
          endDate: endDate ? new Date(endDate) : undefined,
          userId: req.user!.id,
          items: {
            create: items.map((item: { categoryId: string; allocated: number; rollover: boolean }) => ({
              categoryId: item.categoryId,
              allocated: item.allocated,
              rollover: item.rollover ?? false,
            })),
          },
        },
        include: { items: { include: { category: true } } },
      });
      sendSuccess(res, { budget }, 201);
    } catch (err) {
      next(err);
    }
  }

  async getById(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const budget = await prisma.budget.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
        include: { items: { include: { category: true } } },
      });
      if (!budget) return next(new AppError('Budget not found', 404));

      // Enrich with actual spending
      const enriched = await this._enrichBudgetWithSpending(budget);
      sendSuccess(res, { budget: enriched });
    } catch (err) {
      next(err);
    }
  }

  async update(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const existing = await prisma.budget.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
      });
      if (!existing) return next(new AppError('Budget not found', 404));

      const { items, ...data } = req.body;
      const budget = await prisma.budget.update({
        where: { id: req.params.id },
        data: {
          ...data,
          ...(items && {
            items: {
              deleteMany: {},
              create: items,
            },
          }),
        },
        include: { items: { include: { category: true } } },
      });
      sendSuccess(res, { budget });
    } catch (err) {
      next(err);
    }
  }

  async delete(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const existing = await prisma.budget.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
      });
      if (!existing) return next(new AppError('Budget not found', 404));

      await prisma.budget.update({ where: { id: req.params.id }, data: { isActive: false } });
      sendSuccess(res, { message: 'Budget archived' });
    } catch (err) {
      next(err);
    }
  }

  async getProgress(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const budget = await prisma.budget.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
        include: { items: { include: { category: true } } },
      });
      if (!budget) return next(new AppError('Budget not found', 404));

      const enriched = await this._enrichBudgetWithSpending(budget);
      const progress = {
        totalAllocated: enriched.items.reduce((s: number, i: { allocated: number }) => s + i.allocated, 0),
        totalSpent: enriched.items.reduce((s: number, i: { spent: number }) => s + i.spent, 0),
        items: enriched.items,
      };
      sendSuccess(res, { progress });
    } catch (err) {
      next(err);
    }
  }

  private async _enrichBudgetWithSpending(budget: {
    id: string;
    userId: string;
    startDate: Date;
    endDate: Date | null;
    items: Array<{ id: string; categoryId: string; allocated: number; rollover: boolean; category: { id: string; name: string } }>;
  }) {
    const endDate = budget.endDate ?? new Date();
    const itemsWithSpending = await Promise.all(
      budget.items.map(async (item) => {
        const agg = await prisma.transaction.aggregate({
          where: {
            userId: budget.userId,
            categoryId: item.categoryId,
            type: 'DEBIT',
            date: { gte: budget.startDate, lte: endDate },
            isHidden: false,
          },
          _sum: { amount: true },
        });
        return { ...item, spent: agg._sum.amount ?? 0 };
      }),
    );
    return { ...budget, items: itemsWithSpending };
  }
}
