import { AccountController } from '../../controllers/account.controller';
import { prisma } from '../../config/database';
import { AppError } from '../../utils/AppError';

jest.mock('../../services/plaid.service', () => ({
  PlaidService: jest.fn().mockImplementation(() => ({
    createLinkToken: jest.fn().mockResolvedValue('link-token-abc'),
    exchangeAndSync: jest.fn().mockResolvedValue([{ id: 'acc-1', name: 'Chase' }]),
    syncTransactions: jest.fn().mockResolvedValue(undefined),
  })),
}));
jest.mock('../../services/audit.service', () => ({
  AuditService: jest.fn().mockImplementation(() => ({
    log: jest.fn().mockResolvedValue(undefined),
  })),
}));

const ctrl = new AccountController();

const mockJson = jest.fn();
const mockStatus = jest.fn().mockReturnValue({ json: mockJson });
const res = { status: mockStatus } as any;
const next = jest.fn();

const authedReq = (body: Record<string, unknown> = {}, params: Record<string, unknown> = {}) =>
  ({ body, params, user: { id: 'u1', email: 'alice@test.com', role: 'USER' }, ip: '127.0.0.1', headers: {} } as any);

const checkingAccount = { id: 'a1', userId: 'u1', name: 'Chase Checking', type: 'CHECKING', balance: 1000, isHidden: false, createdAt: new Date() };
const creditAccount  = { id: 'a2', userId: 'u1', name: 'Visa Card',       type: 'CREDIT_CARD', balance: 500, isHidden: false, createdAt: new Date() };

beforeEach(() => {
  jest.clearAllMocks();
  mockStatus.mockReturnValue({ json: mockJson });
});

// ── list ──────────────────────────────────────────────────────────────────────
describe('AccountController.list', () => {
  it('returns accounts with net worth summary', async () => {
    (prisma.account.findMany as jest.Mock).mockResolvedValueOnce([checkingAccount, creditAccount]);
    await ctrl.list(authedReq(), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
    const body = mockJson.mock.calls[0][0];
    expect(body.data.summary.assets).toBe(1000);
    expect(body.data.summary.liabilities).toBe(500);
    expect(body.data.summary.netWorth).toBe(500);
  });

  it('returns empty summary for no accounts', async () => {
    (prisma.account.findMany as jest.Mock).mockResolvedValueOnce([]);
    await ctrl.list(authedReq(), res, next);
    const body = mockJson.mock.calls[0][0];
    expect(body.data.summary.netWorth).toBe(0);
  });
});

// ── create ────────────────────────────────────────────────────────────────────
describe('AccountController.create', () => {
  it('creates an account and returns 201', async () => {
    (prisma.account.create as jest.Mock).mockResolvedValueOnce(checkingAccount);
    (prisma.auditLog.create as jest.Mock).mockResolvedValueOnce({});
    await ctrl.create(authedReq({ name: 'Chase', type: 'CHECKING', balance: 0, currency: 'USD' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(201);
    expect(prisma.account.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ userId: 'u1', isManual: true }) }),
    );
  });
});

// ── getById ───────────────────────────────────────────────────────────────────
describe('AccountController.getById', () => {
  it('returns 404 when account not found', async () => {
    (prisma.account.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.getById(authedReq({}, { id: 'a99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('returns the account with balance history', async () => {
    (prisma.account.findFirst as jest.Mock).mockResolvedValueOnce({ ...checkingAccount, balanceHistory: [] });
    await ctrl.getById(authedReq({}, { id: 'a1' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

// ── update ────────────────────────────────────────────────────────────────────
describe('AccountController.update', () => {
  it('returns 404 when account not found', async () => {
    (prisma.account.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.update(authedReq({ name: 'New Name' }, { id: 'a99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('updates and returns the account', async () => {
    (prisma.account.findFirst as jest.Mock).mockResolvedValueOnce(checkingAccount);
    (prisma.account.update as jest.Mock).mockResolvedValueOnce({ ...checkingAccount, name: 'New Name' });
    await ctrl.update(authedReq({ name: 'New Name' }, { id: 'a1' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

// ── delete ────────────────────────────────────────────────────────────────────
describe('AccountController.delete', () => {
  it('returns 404 when account not found', async () => {
    (prisma.account.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.delete(authedReq({}, { id: 'a99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('deletes the account and returns 200', async () => {
    (prisma.account.findFirst as jest.Mock).mockResolvedValueOnce(checkingAccount);
    (prisma.account.delete as jest.Mock).mockResolvedValueOnce({});
    (prisma.auditLog.create as jest.Mock).mockResolvedValueOnce({});
    await ctrl.delete(authedReq({}, { id: 'a1' }), res, next);
    expect(prisma.account.delete).toHaveBeenCalled();
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

// ── getBalanceHistory ─────────────────────────────────────────────────────────
describe('AccountController.getBalanceHistory', () => {
  it('returns 404 when account not found', async () => {
    (prisma.account.findFirst as jest.Mock).mockResolvedValueOnce(null);
    await ctrl.getBalanceHistory(authedReq({}, { id: 'a99' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  it('returns balance history', async () => {
    const history = [{ id: 'h1', accountId: 'a1', balance: 1000, date: new Date() }];
    (prisma.account.findFirst as jest.Mock).mockResolvedValueOnce(checkingAccount);
    (prisma.balanceHistory.findMany as jest.Mock).mockResolvedValueOnce(history);
    await ctrl.getBalanceHistory(authedReq({}, { id: 'a1' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
    expect(mockJson).toHaveBeenCalledWith(expect.objectContaining({ data: { history } }));
  });
});

// ── createPlaidLinkToken ──────────────────────────────────────────────────────
describe('AccountController.createPlaidLinkToken', () => {
  it('returns a link token', async () => {
    await ctrl.createPlaidLinkToken(authedReq(), res, next);
    expect(mockJson).toHaveBeenCalledWith(expect.objectContaining({ data: { linkToken: 'link-token-abc' } }));
  });
});

// ── syncPlaidTransactions ─────────────────────────────────────────────────────
describe('AccountController.syncPlaidTransactions', () => {
  it('returns 400 when account is not Plaid-connected', async () => {
    (prisma.account.findFirst as jest.Mock).mockResolvedValueOnce({ ...checkingAccount, plaidItem: null });
    await ctrl.syncPlaidTransactions(authedReq({}, { id: 'a1' }), res, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
  });

  it('initiates sync and returns 200', async () => {
    (prisma.account.findFirst as jest.Mock).mockResolvedValueOnce({ ...checkingAccount, plaidItem: { id: 'pi1' } });
    await ctrl.syncPlaidTransactions(authedReq({}, { id: 'a1' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});
