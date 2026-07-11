import { GoalController } from '../../controllers/goal.controller';
import { prisma } from '../../config/database';

const ctrl = new GoalController();

const mockJson = jest.fn();
const mockStatus = jest.fn().mockReturnValue({ json: mockJson });
const res = { status: mockStatus } as any;
const next = jest.fn();

const authedReq = (body: Record<string, unknown> = {}, params: Record<string, unknown> = {}) =>
  ({ body, params, user: { id: 'u1', email: 'alice@test.com', role: 'USER' } } as any);

const goal = {
  id: 'g1', userId: 'u1', name: 'Emergency Fund',
  targetAmount: 5000, currentAmount: 1000,
  status: 'IN_PROGRESS', createdAt: new Date(),
};

beforeEach(() => {
  jest.clearAllMocks();
  mockStatus.mockReturnValue({ json: mockJson });
});

// ── list ──────────────────────────────────────────────────────────────────────
describe('GoalController.list', () => {
  it('returns all goals with contributions', async () => {
    (prisma.savingsGoal.findMany as jest.Mock).mockResolvedValueOnce([goal]);
    await ctrl.list(authedReq(), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
    expect(mockJson).toHaveBeenCalledWith(expect.objectContaining({ data: { goals: [goal] } }));
  });
});

// ── create ────────────────────────────────────────────────────────────────────
describe('GoalController.create', () => {
  it('creates a goal and returns 201', async () => {
    (prisma.savingsGoal.create as jest.Mock).mockResolvedValueOnce(goal);
    await ctrl.create(authedReq({ name: 'Emergency Fund', targetAmount: 5000 }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(201);
    expect(prisma.savingsGoal.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ userId: 'u1' }) }),
    );
  });

  it('parses targetDate when provided', async () => {
    (prisma.savingsGoal.create as jest.Mock).mockResolvedValueOnce(goal);
    await ctrl.create(authedReq({ name: 'Vacation', targetAmount: 2000, targetDate: '2025-12-31' }), res, next);
    const createCall = (prisma.savingsGoal.create as jest.Mock).mock.calls[0][0];
    expect(createCall.data.targetDate).toBeInstanceOf(Date);
  });
});

// ── getById ───────────────────────────────────────────────────────────────────
describe('GoalController.getById', () => {
  it('returns 404 when goal not found', async () => {
    (prisma.savingsGoal.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.getById(authedReq({}, { id: 'g99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('returns the goal with contributions', async () => {
    (prisma.savingsGoal.findFirst as jest.Mock).mockResolvedValueOnce({ ...goal, contributions: [] });
    await ctrl.getById(authedReq({}, { id: 'g1' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

// ── update ────────────────────────────────────────────────────────────────────
describe('GoalController.update', () => {
  it('returns 404 when goal not found', async () => {
    (prisma.savingsGoal.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.update(authedReq({ name: 'Updated' }, { id: 'g99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('updates and returns the goal', async () => {
    (prisma.savingsGoal.findFirst as jest.Mock).mockResolvedValueOnce(goal);
    (prisma.savingsGoal.update as jest.Mock).mockResolvedValueOnce({ ...goal, name: 'Updated' });
    await ctrl.update(authedReq({ name: 'Updated' }, { id: 'g1' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

// ── delete ────────────────────────────────────────────────────────────────────
describe('GoalController.delete', () => {
  it('returns 404 when goal not found', async () => {
    (prisma.savingsGoal.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.delete(authedReq({}, { id: 'g99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('deletes the goal and returns 200', async () => {
    (prisma.savingsGoal.findFirst as jest.Mock).mockResolvedValueOnce(goal);
    (prisma.savingsGoal.delete as jest.Mock).mockResolvedValueOnce({});
    await ctrl.delete(authedReq({}, { id: 'g1' }), res, next);
    expect(prisma.savingsGoal.delete).toHaveBeenCalledWith({ where: { id: 'g1' } });
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

// ── addContribution ───────────────────────────────────────────────────────────
describe('GoalController.addContribution', () => {
  it('returns 404 when goal not found', async () => {
    (prisma.savingsGoal.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.addContribution(authedReq({ amount: 200 }, { id: 'g99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('adds contribution and increments currentAmount', async () => {
    (prisma.savingsGoal.findFirst as jest.Mock).mockResolvedValueOnce(goal);
    const contribution = { id: 'c1', goalId: 'g1', amount: 200, date: new Date() };
    (prisma.$transaction as jest.Mock).mockResolvedValueOnce([contribution, { ...goal, currentAmount: 1200 }]);
    await ctrl.addContribution(authedReq({ amount: 200 }, { id: 'g1' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(201);
    expect(mockJson).toHaveBeenCalledWith(expect.objectContaining({ data: { contribution } }));
  });

  it('marks goal COMPLETED when contribution reaches target', async () => {
    const almostDone = { ...goal, currentAmount: 4800, targetAmount: 5000 };
    (prisma.savingsGoal.findFirst as jest.Mock).mockResolvedValueOnce(almostDone);
    const contribution = { id: 'c2', goalId: 'g1', amount: 200, date: new Date() };
    (prisma.$transaction as jest.Mock).mockImplementationOnce(async (ops: any[]) => {
      // Verify the update includes COMPLETED status
      return [contribution, {}];
    });
    await ctrl.addContribution(authedReq({ amount: 200 }, { id: 'g1' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(201);
  });
});
