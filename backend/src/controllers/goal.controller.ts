import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { prisma } from '../config/database';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/response';

export class GoalController {
  async list(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const goals = await prisma.savingsGoal.findMany({
        where: { userId: req.user!.id },
        include: { contributions: { orderBy: { date: 'desc' }, take: 10 } },
        orderBy: { createdAt: 'desc' },
      });
      sendSuccess(res, { goals });
    } catch (err) {
      next(err);
    }
  }

  async create(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const goal = await prisma.savingsGoal.create({
        data: { ...req.body, userId: req.user!.id, targetDate: req.body.targetDate ? new Date(req.body.targetDate) : undefined },
      });
      sendSuccess(res, { goal }, 201);
    } catch (err) {
      next(err);
    }
  }

  async getById(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const goal = await prisma.savingsGoal.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
        include: { contributions: { orderBy: { date: 'desc' } } },
      });
      if (!goal) return next(new AppError('Goal not found', 404));
      sendSuccess(res, { goal });
    } catch (err) {
      next(err);
    }
  }

  async update(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const existing = await prisma.savingsGoal.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
      });
      if (!existing) return next(new AppError('Goal not found', 404));

      const goal = await prisma.savingsGoal.update({
        where: { id: req.params.id },
        data: req.body,
      });
      sendSuccess(res, { goal });
    } catch (err) {
      next(err);
    }
  }

  async delete(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const existing = await prisma.savingsGoal.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
      });
      if (!existing) return next(new AppError('Goal not found', 404));

      await prisma.savingsGoal.delete({ where: { id: req.params.id } });
      sendSuccess(res, { message: 'Goal deleted' });
    } catch (err) {
      next(err);
    }
  }

  async addContribution(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const goal = await prisma.savingsGoal.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
      });
      if (!goal) return next(new AppError('Goal not found', 404));

      const { amount, note } = req.body;
      const [contribution] = await prisma.$transaction([
        prisma.goalContribution.create({
          data: { goalId: goal.id, amount, note },
        }),
        prisma.savingsGoal.update({
          where: { id: goal.id },
          data: {
            currentAmount: { increment: amount },
            status: goal.currentAmount + amount >= goal.targetAmount ? 'COMPLETED' : undefined,
          },
        }),
      ]);

      sendSuccess(res, { contribution }, 201);
    } catch (err) {
      next(err);
    }
  }
}
