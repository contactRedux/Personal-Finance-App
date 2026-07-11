import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { prisma } from '../config/database';
import { sendSuccess } from '../utils/response';
import { AnalyticsService } from '../services/analytics.service';

const analyticsService = new AnalyticsService();

export class AnalyticsController {
  async getSpendingByCategory(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { startDate, endDate, accountId } = req.query as Record<string, string>;
      const result = await analyticsService.spendingByCategory(
        req.user!.id,
        startDate ? new Date(startDate) : undefined,
        endDate ? new Date(endDate) : undefined,
        accountId,
      );
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  async getIncomeVsExpense(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { months = '6' } = req.query as { months: string };
      const result = await analyticsService.incomeVsExpense(req.user!.id, parseInt(months));
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  async getNetWorthTrend(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { months = '12' } = req.query as { months: string };
      const result = await analyticsService.netWorthTrend(req.user!.id, parseInt(months));
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  async getCashFlow(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { startDate, endDate } = req.query as Record<string, string>;
      const result = await analyticsService.cashFlow(
        req.user!.id,
        startDate ? new Date(startDate) : undefined,
        endDate ? new Date(endDate) : undefined,
      );
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  async getDashboard(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await analyticsService.dashboardSummary(req.user!.id);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  async getTopMerchants(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { startDate, endDate, limit = '10' } = req.query as Record<string, string>;
      const result = await analyticsService.topMerchants(
        req.user!.id,
        startDate ? new Date(startDate) : undefined,
        endDate ? new Date(endDate) : undefined,
        parseInt(limit),
      );
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  async getSpendingTrend(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { categoryId, months = '6' } = req.query as Record<string, string>;
      const result = await analyticsService.spendingTrend(req.user!.id, categoryId, parseInt(months));
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }
}
