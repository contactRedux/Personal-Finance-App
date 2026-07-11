import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { prisma } from '../config/database';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/response';

export class CategoryController {
  async list(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const categories = await prisma.category.findMany({
        where: { OR: [{ userId: req.user!.id }, { isSystem: true }] },
        include: { children: true },
        orderBy: { name: 'asc' },
      });
      sendSuccess(res, { categories });
    } catch (err) {
      next(err);
    }
  }

  async create(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const category = await prisma.category.create({
        data: { ...req.body, userId: req.user!.id, isSystem: false },
      });
      sendSuccess(res, { category }, 201);
    } catch (err) {
      next(err);
    }
  }

  async update(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const existing = await prisma.category.findFirst({
        where: { id: req.params.id, userId: req.user!.id, isSystem: false },
      });
      if (!existing) return next(new AppError('Category not found', 404));

      const category = await prisma.category.update({ where: { id: req.params.id }, data: req.body });
      sendSuccess(res, { category });
    } catch (err) {
      next(err);
    }
  }

  async delete(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const existing = await prisma.category.findFirst({
        where: { id: req.params.id, userId: req.user!.id, isSystem: false },
      });
      if (!existing) return next(new AppError('Category not found', 404));

      await prisma.category.delete({ where: { id: req.params.id } });
      sendSuccess(res, { message: 'Category deleted' });
    } catch (err) {
      next(err);
    }
  }
}
