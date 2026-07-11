import { TransactionController } from '../../controllers/transaction.controller';
import { prisma } from '../../config/database';

jest.mock('../../services/audit.service', () => ({
  AuditService: jest.fn().mockImplementation(() => ({
    log: jest.fn().mockResolvedValue(undefined),
  })),
}));

const ctrl = new TransactionController();

const mockJson = jest.fn();
const mockStatus = jest.fn().mockReturnValue({ json: mockJson });
const res = { status: mockStatus } as any;
const next = jest.fn();

const authedReq = (
  body: Record<string, unknown> = {},
  params: Record<string, unknown> = {},
  query: Record<string, unknown> = {},
) => ({ body, params, query, user: { id: 'u1', email: 'alice@test.com', role: 'USER' } } as any);

const tx = {
  id: 'tx1', userId: 'u1', accountId: 'a1', amount: 50.00,
  currency: 'USD', date: new Date(), name: 'Coffee Shop',
  type: 'DEBIT', status: 'CLEARED', isHidden: false, isFlagged: false,
  isPending: false, isRecurring: false,
};
const account = { id: 'a1', userId: 'u1', name: 'Chase', type: 'CHECKING', balance: 1000 };

beforeEach(() => {
  jest.clearAllMocks();
  mockStatus.mockReturnValue({ json: mockJson });
});

// ── list ──────────────────────────────────────────────────────────────────────
describe('TransactionController.list', () => {
  it('returns paginated transactions', async () => {
    (prisma.transaction.findMany as jest.Mock).mockResolvedValueOnce([tx]);
    (prisma.transaction.count as jest.Mock).mockResolvedValueOnce(1);
    await ctrl.list(authedReq({}, {}, { page: '1', limit: '20' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
    const body = mockJson.mock.calls[0][0];
    expect(body.data.transactions).toHaveLength(1);
    expect(body.meta).toBeDefined();
  });

  it('caps limit at 100', async () => {
    (prisma.transaction.findMany as jest.Mock).mockResolvedValueOnce([]);
    (prisma.transaction.count as jest.Mock).mockResolvedValueOnce(0);
    await ctrl.list(authedReq({}, {}, { page: '1', limit: '9999' }), res, next);
    const call = (prisma.transaction.findMany as jest.Mock).mock.calls[0][0];
    expect(call.take).toBe(100);
  });

  it('applies isFlagged filter', async () => {
    (prisma.transaction.findMany as jest.Mock).mockResolvedValueOnce([]);
    (prisma.transaction.count as jest.Mock).mockResolvedValueOnce(0);
    await ctrl.list(authedReq({}, {}, { isFlagged: 'true' }), res, next);
    const call = (prisma.transaction.findMany as jest.Mock).mock.calls[0][0];
    expect(call.where.isFlagged).toBe(true);
  });
});

// ── create ────────────────────────────────────────────────────────────────────
describe('TransactionController.create', () => {
  it('returns 404 when account not found', async () => {
    (prisma.account.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.create(authedReq({ accountId: 'a99', amount: 50, date: '2024-01-01', name: 'Test', type: 'DEBIT' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('creates a DEBIT transaction and decrements balance', async () => {
    (prisma.account.findFirst as jest.Mock).mockResolvedValueOnce(account);
    (prisma.transaction.create as jest.Mock).mockResolvedValueOnce({ ...tx, type: 'DEBIT' });
    (prisma.account.update as jest.Mock).mockResolvedValueOnce({});
    await ctrl.create(authedReq({ accountId: 'a1', amount: 50, date: '2024-01-01', name: 'Coffee', type: 'DEBIT' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(201);
    const updateCall = (prisma.account.update as jest.Mock).mock.calls[0][0];
    expect(updateCall.data.balance.increment).toBe(-50);
  });

  it('creates a CREDIT transaction and increments balance', async () => {
    (prisma.account.findFirst as jest.Mock).mockResolvedValueOnce(account);
    (prisma.transaction.create as jest.Mock).mockResolvedValueOnce({ ...tx, type: 'CREDIT', amount: 200 });
    (prisma.account.update as jest.Mock).mockResolvedValueOnce({});
    await ctrl.create(authedReq({ accountId: 'a1', amount: 200, date: '2024-01-01', name: 'Salary', type: 'CREDIT' }), res, next);
    const updateCall = (prisma.account.update as jest.Mock).mock.calls[0][0];
    expect(updateCall.data.balance.increment).toBe(200);
  });
});

// ── getById ───────────────────────────────────────────────────────────────────
describe('TransactionController.getById', () => {
  it('returns 404 when not found', async () => {
    (prisma.transaction.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.getById(authedReq({}, { id: 'tx99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('returns the transaction', async () => {
    (prisma.transaction.findFirst as jest.Mock).mockResolvedValueOnce({ ...tx, tags: [], attachments: [], splits: [] });
    await ctrl.getById(authedReq({}, { id: 'tx1' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

// ── update ────────────────────────────────────────────────────────────────────
describe('TransactionController.update', () => {
  it('returns 404 when not found', async () => {
    (prisma.transaction.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.update(authedReq({ note: 'lunch' }, { id: 'tx99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('updates and returns the transaction', async () => {
    (prisma.transaction.findFirst as jest.Mock).mockResolvedValueOnce(tx);
    (prisma.transaction.update as jest.Mock).mockResolvedValueOnce({ ...tx, note: 'lunch' });
    await ctrl.update(authedReq({ note: 'lunch' }, { id: 'tx1' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

// ── delete ────────────────────────────────────────────────────────────────────
describe('TransactionController.delete', () => {
  it('returns 404 when not found', async () => {
    (prisma.transaction.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.delete(authedReq({}, { id: 'tx99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('soft-deletes (sets isHidden=true) and returns 200', async () => {
    (prisma.transaction.findFirst as jest.Mock).mockResolvedValueOnce(tx);
    (prisma.transaction.update as jest.Mock).mockResolvedValueOnce({});
    await ctrl.delete(authedReq({}, { id: 'tx1' }), res, next);
    const updateCall = (prisma.transaction.update as jest.Mock).mock.calls[0][0];
    expect(updateCall.data).toEqual({ isHidden: true });
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

// ── bulkCategorize ────────────────────────────────────────────────────────────
describe('TransactionController.bulkCategorize', () => {
  it('updates all transactions and returns count', async () => {
    (prisma.transaction.updateMany as jest.Mock).mockResolvedValueOnce({ count: 3 });
    await ctrl.bulkCategorize(authedReq({ transactionIds: ['t1', 't2', 't3'], categoryId: 'cat1' }), res, next);
    expect(mockJson).toHaveBeenCalledWith(expect.objectContaining({ data: { updated: 3 } }));
  });
});

// ── splitTransaction ──────────────────────────────────────────────────────────
describe('TransactionController.splitTransaction', () => {
  it('returns 404 when transaction not found', async () => {
    (prisma.transaction.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.splitTransaction(authedReq({ splits: [] }, { id: 'tx99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('returns 400 when split amounts do not sum to total', async () => {
    (prisma.transaction.findFirst as jest.Mock).mockResolvedValueOnce({ ...tx, amount: 100 });
    await ctrl.splitTransaction(
      authedReq({ splits: [{ accountId: 'a1', amount: 40 }, { accountId: 'a2', amount: 40 }] }, { id: 'tx1' }),
      res, next,
    );
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
  });

  it('creates split records when amounts are correct', async () => {
    (prisma.transaction.findFirst as jest.Mock).mockResolvedValueOnce({ ...tx, amount: 100 });
    (prisma.transactionSplit.deleteMany as jest.Mock).mockResolvedValueOnce({});
    (prisma.transactionSplit.createMany as jest.Mock).mockResolvedValueOnce({ count: 2 });
    await ctrl.splitTransaction(
      authedReq({ splits: [{ accountId: 'a1', amount: 60 }, { accountId: 'a2', amount: 40 }] }, { id: 'tx1' }),
      res, next,
    );
    expect(prisma.transactionSplit.createMany).toHaveBeenCalled();
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

// ── flag ──────────────────────────────────────────────────────────────────────
describe('TransactionController.flag', () => {
  it('returns 404 when transaction not found', async () => {
    (prisma.transaction.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.flag(authedReq({}, { id: 'tx99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('toggles isFlagged from false to true', async () => {
    (prisma.transaction.findFirst as jest.Mock).mockResolvedValueOnce({ ...tx, isFlagged: false });
    (prisma.transaction.update as jest.Mock).mockResolvedValueOnce({ ...tx, isFlagged: true });
    await ctrl.flag(authedReq({}, { id: 'tx1' }), res, next);
    const updateCall = (prisma.transaction.update as jest.Mock).mock.calls[0][0];
    expect(updateCall.data.isFlagged).toBe(true);
    expect(mockJson).toHaveBeenCalledWith(expect.objectContaining({ data: { isFlagged: true } }));
  });

  it('toggles isFlagged from true to false', async () => {
    (prisma.transaction.findFirst as jest.Mock).mockResolvedValueOnce({ ...tx, isFlagged: true });
    (prisma.transaction.update as jest.Mock).mockResolvedValueOnce({ ...tx, isFlagged: false });
    await ctrl.flag(authedReq({}, { id: 'tx1' }), res, next);
    const updateCall = (prisma.transaction.update as jest.Mock).mock.calls[0][0];
    expect(updateCall.data.isFlagged).toBe(false);
  });
});
