import { BudgetController } from '../../controllers/budget.controller';
import { prisma } from '../../config/database';

const ctrl = new BudgetController();

const mockJson = jest.fn();
const mockStatus = jest.fn().mockReturnValue({ json: mockJson });
const res = { status: mockStatus } as any;
const next = jest.fn();

const authedReq = (body: Record<string, unknown> = {}, params: Record<string, unknown> = {}) =>
  ({ body, params, user: { id: 'u1', email: 'alice@test.com', role: 'USER' } } as any);

const category = { id: 'cat1', name: 'Food', type: 'EXPENSE', isSystem: true };
const budgetItem = { id: 'bi1', categoryId: 'cat1', allocated: 500, spent: 0, rollover: false, category };
const budget = {
  id: 'b1', userId: 'u1', name: 'June', period: 'MONTHLY',
  startDate: new Date('2024-06-01'), endDate: new Date('2024-06-30'),
  isActive: true, items: [budgetItem],
};

beforeEach(() => {
  jest.clearAllMocks();
  mockStatus.mockReturnValue({ json: mockJson });
});

// ── list ──────────────────────────────────────────────────────────────────────
describe('BudgetController.list', () => {
  it('returns active budgets with items', async () => {
    (prisma.budget.findMany as jest.Mock).mockResolvedValueOnce([budget]);
    await ctrl.list(authedReq(), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
    expect(mockJson).toHaveBeenCalledWith(expect.objectContaining({ data: { budgets: [budget] } }));
  });

  it('returns empty array when no budgets', async () => {
    (prisma.budget.findMany as jest.Mock).mockResolvedValueOnce([]);
    await ctrl.list(authedReq(), res, next);
    expect(mockJson).toHaveBeenCalledWith(expect.objectContaining({ data: { budgets: [] } }));
  });
});

// ── create ────────────────────────────────────────────────────────────────────
describe('BudgetController.create', () => {
  it('creates a budget with items and returns 201', async () => {
    (prisma.budget.create as jest.Mock).mockResolvedValueOnce(budget);
    await ctrl.create(
      authedReq({ name: 'June', period: 'MONTHLY', startDate: '2024-06-01', items: [{ categoryId: 'cat1', allocated: 500, rollover: false }] }),
      res, next,
    );
    expect(mockStatus).toHaveBeenCalledWith(201);
    expect(prisma.budget.create).toHaveBeenCalled();
  });
});

// ── getById ───────────────────────────────────────────────────────────────────
describe('BudgetController.getById', () => {
  it('returns 404 when budget not found', async () => {
    (prisma.budget.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.getById(authedReq({}, { id: 'b99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('returns budget enriched with spending', async () => {
    (prisma.budget.findFirst as jest.Mock).mockResolvedValueOnce(budget);
    (prisma.transaction.aggregate as jest.Mock).mockResolvedValueOnce({ _sum: { amount: 120 } });
    await ctrl.getById(authedReq({}, { id: 'b1' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
    const body = mockJson.mock.calls[0][0];
    expect(body.data.budget.items[0].spent).toBe(120);
  });

  it('shows 0 spent when aggregate returns null', async () => {
    (prisma.budget.findFirst as jest.Mock).mockResolvedValueOnce(budget);
    (prisma.transaction.aggregate as jest.Mock).mockResolvedValueOnce({ _sum: { amount: null } });
    await ctrl.getById(authedReq({}, { id: 'b1' }), res, next);
    const body = mockJson.mock.calls[0][0];
    expect(body.data.budget.items[0].spent).toBe(0);
  });
});

// ── update ────────────────────────────────────────────────────────────────────
describe('BudgetController.update', () => {
  it('returns 404 when budget not found', async () => {
    (prisma.budget.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.update(authedReq({ name: 'July' }, { id: 'b99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('updates and returns the budget', async () => {
    (prisma.budget.findFirst as jest.Mock).mockResolvedValueOnce(budget);
    (prisma.budget.update as jest.Mock).mockResolvedValueOnce({ ...budget, name: 'July' });
    await ctrl.update(authedReq({ name: 'July' }, { id: 'b1' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

// ── delete ────────────────────────────────────────────────────────────────────
describe('BudgetController.delete', () => {
  it('returns 404 when budget not found', async () => {
    (prisma.budget.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.delete(authedReq({}, { id: 'b99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('archives budget (sets isActive=false)', async () => {
    (prisma.budget.findFirst as jest.Mock).mockResolvedValueOnce(budget);
    (prisma.budget.update as jest.Mock).mockResolvedValueOnce({});
    await ctrl.delete(authedReq({}, { id: 'b1' }), res, next);
    const updateCall = (prisma.budget.update as jest.Mock).mock.calls[0][0];
    expect(updateCall.data).toEqual({ isActive: false });
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

// ── getProgress ───────────────────────────────────────────────────────────────
describe('BudgetController.getProgress', () => {
  it('returns 404 when budget not found', async () => {
    (prisma.budget.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.getProgress(authedReq({}, { id: 'b99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('returns totalAllocated and totalSpent', async () => {
    (prisma.budget.findFirst as jest.Mock).mockResolvedValueOnce(budget);
    (prisma.transaction.aggregate as jest.Mock).mockResolvedValueOnce({ _sum: { amount: 200 } });
    await ctrl.getProgress(authedReq({}, { id: 'b1' }), res, next);
    const body = mockJson.mock.calls[0][0];
    expect(body.data.progress.totalAllocated).toBe(500);
    expect(body.data.progress.totalSpent).toBe(200);
  });
});
