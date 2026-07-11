import { Response, NextFunction } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';
import { prisma } from '../config/database';
import { AppError } from '../utils/AppError';
import { sendSuccess, paginate } from '../utils/response';
import { AuditService } from '../services/audit.service';

const auditService = new AuditService();

export class TransactionController {
  async list(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        page = '1',
        limit = '20',
        accountId,
        categoryId,
        type,
        status,
        startDate,
        endDate,
        search,
        minAmount,
        maxAmount,
        isFlagged,
        tagIds,
      } = req.query as Record<string, string>;

      const skip = (parseInt(page) - 1) * parseInt(limit);
      const take = Math.min(parseInt(limit), 100);

      const where: Record<string, unknown> = {
        userId: req.user!.id,
        isHidden: false,
        ...(accountId && { accountId }),
        ...(categoryId && { categoryId }),
        ...(type && { type }),
        ...(status && { status }),
        ...(isFlagged === 'true' && { isFlagged: true }),
        ...(startDate || endDate
          ? { date: { ...(startDate && { gte: new Date(startDate) }), ...(endDate && { lte: new Date(endDate) }) } }
          : {}),
        ...(minAmount || maxAmount
          ? { amount: { ...(minAmount && { gte: parseFloat(minAmount) }), ...(maxAmount && { lte: parseFloat(maxAmount) }) } }
          : {}),
        ...(search && { name: { contains: search, mode: 'insensitive' } }),
        ...(tagIds && { tags: { some: { tagId: { in: tagIds.split(',') } } } }),
      };

      const [transactions, total] = await Promise.all([
        prisma.transaction.findMany({
          where,
          skip,
          take,
          orderBy: { date: 'desc' },
          include: {
            category: { select: { id: true, name: true, icon: true, color: true } },
            account: { select: { id: true, name: true, type: true } },
            tags: { include: { tag: true } },
            attachments: true,
          },
        }),
        prisma.transaction.count({ where }),
      ]);

      sendSuccess(res, { transactions }, 200, paginate(parseInt(page), take, total));
    } catch (err) {
      next(err);
    }
  }

  async create(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const account = await prisma.account.findFirst({
        where: { id: req.body.accountId, userId: req.user!.id },
      });
      if (!account) return next(new AppError('Account not found', 404));

      const { tags, ...txData } = req.body;

      const transaction = await prisma.transaction.create({
        data: {
          ...txData,
          userId: req.user!.id,
          tags: tags?.length
            ? { create: tags.map((tagId: string) => ({ tagId })) }
            : undefined,
        },
        include: { category: true, account: true, tags: { include: { tag: true } } },
      });

      // Update account balance
      const delta = transaction.type === 'CREDIT' ? transaction.amount : -transaction.amount;
      await prisma.account.update({
        where: { id: account.id },
        data: { balance: { increment: delta } },
      });

      sendSuccess(res, { transaction }, 201);
    } catch (err) {
      next(err);
    }
  }

  async getById(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const transaction = await prisma.transaction.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
        include: {
          category: true,
          account: true,
          tags: { include: { tag: true } },
          attachments: true,
          splits: true,
        },
      });
      if (!transaction) return next(new AppError('Transaction not found', 404));
      sendSuccess(res, { transaction });
    } catch (err) {
      next(err);
    }
  }

  async update(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const existing = await prisma.transaction.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
      });
      if (!existing) return next(new AppError('Transaction not found', 404));

      const { tags, ...data } = req.body;
      const transaction = await prisma.transaction.update({
        where: { id: req.params.id },
        data: {
          ...data,
          ...(tags !== undefined && {
            tags: {
              deleteMany: {},
              create: tags.map((tagId: string) => ({ tagId })),
            },
          }),
        },
        include: { category: true, account: true, tags: { include: { tag: true } } },
      });
      sendSuccess(res, { transaction });
    } catch (err) {
      next(err);
    }
  }

  async delete(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const existing = await prisma.transaction.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
      });
      if (!existing) return next(new AppError('Transaction not found', 404));

      await prisma.transaction.update({
        where: { id: req.params.id },
        data: { isHidden: true },
      });
      sendSuccess(res, { message: 'Transaction removed' });
    } catch (err) {
      next(err);
    }
  }

  async bulkCategorize(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { transactionIds, categoryId } = req.body;
      await prisma.transaction.updateMany({
        where: { id: { in: transactionIds }, userId: req.user!.id },
        data: { categoryId },
      });
      sendSuccess(res, { updated: transactionIds.length });
    } catch (err) {
      next(err);
    }
  }

  async splitTransaction(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const transaction = await prisma.transaction.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
      });
      if (!transaction) return next(new AppError('Transaction not found', 404));

      const { splits } = req.body; // [{ accountId, amount, note }]
      const splitTotal = splits.reduce((s: number, sp: { amount: number }) => s + sp.amount, 0);
      if (Math.abs(splitTotal - transaction.amount) > 0.01) {
        return next(new AppError('Split amounts must equal transaction total', 400));
      }

      await prisma.transactionSplit.deleteMany({ where: { transactionId: transaction.id } });
      await prisma.transactionSplit.createMany({
        data: splits.map((s: { accountId: string; amount: number; note?: string }) => ({
          transactionId: transaction.id,
          userId: req.user!.id,
          accountId: s.accountId,
          amount: s.amount,
          note: s.note,
        })),
      });

      sendSuccess(res, { message: 'Transaction split successfully' });
    } catch (err) {
      next(err);
    }
  }

  async flag(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const transaction = await prisma.transaction.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
      });
      if (!transaction) return next(new AppError('Transaction not found', 404));

      const updated = await prisma.transaction.update({
        where: { id: req.params.id },
        data: { isFlagged: !transaction.isFlagged },
      });
      sendSuccess(res, { isFlagged: updated.isFlagged });
    } catch (err) {
      next(err);
    }
  }
}
