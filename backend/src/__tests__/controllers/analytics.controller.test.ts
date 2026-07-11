import { AnalyticsController } from '../../controllers/analytics.controller';

jest.mock('../../services/analytics.service', () => ({
  AnalyticsService: jest.fn().mockImplementation(() => ({
    spendingByCategory: jest.fn().mockResolvedValue({ categories: [], totalSpend: 0 }),
    incomeVsExpense: jest.fn().mockResolvedValue({ data: [] }),
    netWorthTrend: jest.fn().mockResolvedValue({ snapshots: [] }),
    cashFlow: jest.fn().mockResolvedValue({ inflow: 0, outflow: 0, net: 0, transactionCount: 0 }),
    dashboardSummary: jest.fn().mockResolvedValue({ netWorth: 0, accounts: [], monthlyExpense: 0, monthlyIncome: 0, pendingBills: 0, activeGoals: [], recentTransactions: [] }),
    topMerchants: jest.fn().mockResolvedValue({ merchants: [] }),
    spendingTrend: jest.fn().mockResolvedValue({ trend: [] }),
  })),
}));

const ctrl = new AnalyticsController();

const mockJson = jest.fn();
const mockStatus = jest.fn().mockReturnValue({ json: mockJson });
const res = { status: mockStatus } as any;
const next = jest.fn();

const authedReq = (query: Record<string, unknown> = {}) =>
  ({ query, user: { id: 'u1', email: 'alice@test.com', role: 'USER' } } as any);

beforeEach(() => {
  jest.clearAllMocks();
  mockStatus.mockReturnValue({ json: mockJson });
});

describe('AnalyticsController.getDashboard', () => {
  it('returns dashboard data with 200', async () => {
    await ctrl.getDashboard(authedReq(), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

describe('AnalyticsController.getSpendingByCategory', () => {
  it('returns spending breakdown with 200', async () => {
    await ctrl.getSpendingByCategory(authedReq({ startDate: '2024-06-01', endDate: '2024-06-30' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

describe('AnalyticsController.getIncomeVsExpense', () => {
  it('returns income vs expense data with 200', async () => {
    await ctrl.getIncomeVsExpense(authedReq({ months: '6' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

describe('AnalyticsController.getNetWorthTrend', () => {
  it('returns net worth trend with 200', async () => {
    await ctrl.getNetWorthTrend(authedReq({ months: '12' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

describe('AnalyticsController.getCashFlow', () => {
  it('returns cash flow with 200', async () => {
    await ctrl.getCashFlow(authedReq(), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

describe('AnalyticsController.getTopMerchants', () => {
  it('returns top merchants with 200', async () => {
    await ctrl.getTopMerchants(authedReq({ limit: '10' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});

describe('AnalyticsController.getSpendingTrend', () => {
  it('returns spending trend with 200', async () => {
    await ctrl.getSpendingTrend(authedReq({ months: '6' }), res, next);
    expect(mockStatus).toHaveBeenCalledWith(200);
  });
});
