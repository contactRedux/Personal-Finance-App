import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { prisma } from '../config/database';
import { AppError } from '../utils/AppError';
import { sendSuccess, paginate } from '../utils/response';
import { PlaidService } from '../services/plaid.service';
import { AuditService } from '../services/audit.service';

const plaidService = new PlaidService();
const auditService = new AuditService();

export class AccountController {
  async list(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const accounts = await prisma.account.findMany({
        where: { userId: req.user!.id, isHidden: false },
        orderBy: { createdAt: 'asc' },
      });
      const totals = accounts.reduce(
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
      sendSuccess(res, { accounts, summary: { ...totals, netWorth: totals.assets - totals.liabilities } });
    } catch (err) {
      next(err);
    }
  }

  async create(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = req.body;
      const account = await prisma.account.create({
        data: { ...data, userId: req.user!.id, isManual: true },
      });
      await auditService.log(req.user!.id, 'CREATE_ACCOUNT', 'account', account.id, req);
      sendSuccess(res, { account }, 201);
    } catch (err) {
      next(err);
    }
  }

  async getById(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const account = await prisma.account.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
        include: { balanceHistory: { orderBy: { date: 'desc' }, take: 30 } },
      });
      if (!account) return next(new AppError('Account not found', 404));
      sendSuccess(res, { account });
    } catch (err) {
      next(err);
    }
  }

  async update(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const existing = await prisma.account.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
      });
      if (!existing) return next(new AppError('Account not found', 404));

      const account = await prisma.account.update({
        where: { id: req.params.id },
        data: req.body,
      });
      sendSuccess(res, { account });
    } catch (err) {
      next(err);
    }
  }

  async delete(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const existing = await prisma.account.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
      });
      if (!existing) return next(new AppError('Account not found', 404));

      await prisma.account.delete({ where: { id: req.params.id } });
      await auditService.log(req.user!.id, 'DELETE_ACCOUNT', 'account', req.params.id, req);
      sendSuccess(res, { message: 'Account deleted' });
    } catch (err) {
      next(err);
    }
  }

  async getBalanceHistory(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const account = await prisma.account.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
      });
      if (!account) return next(new AppError('Account not found', 404));

      const history = await prisma.balanceHistory.findMany({
        where: { accountId: req.params.id },
        orderBy: { date: 'asc' },
        take: 90,
      });
      sendSuccess(res, { history });
    } catch (err) {
      next(err);
    }
  }

  // ── Plaid link flow ───────────────────────────────────────
  async createPlaidLinkToken(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const linkToken = await plaidService.createLinkToken(req.user!.id);
      sendSuccess(res, { linkToken });
    } catch (err) {
      next(err);
    }
  }

  async exchangePlaidPublicToken(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { publicToken, institutionId, institutionName } = req.body;
      const accounts = await plaidService.exchangeAndSync(
        req.user!.id,
        publicToken,
        institutionId,
        institutionName,
      );
      sendSuccess(res, { accounts }, 201);
    } catch (err) {
      next(err);
    }
  }

  async syncPlaidTransactions(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const account = await prisma.account.findFirst({
        where: { id, userId: req.user!.id },
        include: { plaidItem: true },
      });
      if (!account?.plaidItem) return next(new AppError('Not a Plaid-connected account', 400));

      await plaidService.syncTransactions(account.plaidItem.id);
      sendSuccess(res, { message: 'Sync initiated' });
    } catch (err) {
      next(err);
    }
  }
}
