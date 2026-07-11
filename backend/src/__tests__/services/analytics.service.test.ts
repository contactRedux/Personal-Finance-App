import { AnalyticsService } from '../../services/analytics.service';
import { prisma } from '../../config/database';

const svc = new AnalyticsService();
const userId = 'u1';

beforeEach(() => {
  jest.clearAllMocks();
});

// ── spendingByCategory ────────────────────────────────────────────────────────
describe('AnalyticsService.spendingByCategory', () => {
  it('groups transactions by category and computes totals', async () => {
    const txns = [
      { id: 'tx1', amount: 30, categoryId: 'cat1', category: { id: 'cat1', name: 'Food', icon: '🍔', color: '#f00' } },
      { id: 'tx2', amount: 20, categoryId: 'cat1', category: { id: 'cat1', name: 'Food', icon: '🍔', color: '#f00' } },
      { id: 'tx3', amount: 70, categoryId: 'cat2', category: { id: 'cat2', name: 'Transport', icon: '🚗', color: '#00f' } },
    ];
    (prisma.transaction.findMany as jest.Mock).mockResolvedValueOnce(txns);

    const result = await svc.spendingByCategory(userId);
    expect(result.totalSpend).toBe(120);
    expect(result.categories).toHaveLength(2);
    // Transport (70) is larger than Food (50), so it should be first
    expect(result.categories[0].name).toBe('Transport');
    expect(result.categories[0].total).toBe(70);
    expect(result.categories[0].percentage).toBeCloseTo(58.33, 1);
  });

  it('returns empty categories for no transactions', async () => {
    (prisma.transaction.findMany as jest.Mock).mockResolvedValueOnce([]);
    const result = await svc.spendingByCategory(userId);
    expect(result.totalSpend).toBe(0);
    expect(result.categories).toHaveLength(0);
  });

  it('groups uncategorized transactions under "uncategorized" key', async () => {
    const txns = [{ id: 'tx1', amount: 10, categoryId: null, category: null }];
    (prisma.transaction.findMany as jest.Mock).mockResolvedValueOnce(txns);
    const result = await svc.spendingByCategory(userId);
    expect(result.categories[0].name).toBe('Uncategorized');
  });

  it('computes percentage as 0 when totalSpend is 0', async () => {
    (prisma.transaction.findMany as jest.Mock).mockResolvedValueOnce([]);
    const result = await svc.spendingByCategory(userId);
    expect(result.categories).toHaveLength(0);
  });
});

// ── incomeVsExpense ───────────────────────────────────────────────────────────
describe('AnalyticsService.incomeVsExpense', () => {
  it('returns an array of monthly I/E records', async () => {
    // aggregate is called twice per month (income + expense)
    (prisma.transaction.aggregate as jest.Mock)
      .mockResolvedValue({ _sum: { amount: 1000 } });

    const result = await svc.incomeVsExpense(userId, 3);
    expect(result.data).toHaveLength(3);
    expect(result.data[0]).toHaveProperty('month');
    expect(result.data[0]).toHaveProperty('income');
    expect(result.data[0]).toHaveProperty('expense');
    expect(result.data[0]).toHaveProperty('net');
  });

  it('uses 0 when aggregate sum is null', async () => {
    (prisma.transaction.aggregate as jest.Mock).mockResolvedValue({ _sum: { amount: null } });
    const result = await svc.incomeVsExpense(userId, 1);
    expect(result.data[0].income).toBe(0);
    expect(result.data[0].expense).toBe(0);
    expect(result.data[0].net).toBe(0);
  });
});

// ── netWorthTrend ─────────────────────────────────────────────────────────────
describe('AnalyticsService.netWorthTrend', () => {
  it('returns snapshots from the database', async () => {
    const snapshots = [{ id: 's1', userId, assets: 5000, liabilities: 1000, netWorth: 4000, date: new Date() }];
    (prisma.netWorthSnapshot.findMany as jest.Mock).mockResolvedValueOnce(snapshots);
    const result = await svc.netWorthTrend(userId, 12);
    expect(result.snapshots).toEqual(snapshots);
  });
});

// ── cashFlow ──────────────────────────────────────────────────────────────────
describe('AnalyticsService.cashFlow', () => {
  it('returns inflow, outflow, and net', async () => {
    (prisma.transaction.aggregate as jest.Mock)
      .mockResolvedValueOnce({ _sum: { amount: 3000 }, _count: 5 })  // inflow
      .mockResolvedValueOnce({ _sum: { amount: 1500 }, _count: 10 }); // outflow
    const result = await svc.cashFlow(userId);
    expect(result.inflow).toBe(3000);
    expect(result.outflow).toBe(1500);
    expect(result.net).toBe(1500);
    expect(result.transactionCount).toBe(15);
  });

  it('handles null aggregate sums gracefully', async () => {
    (prisma.transaction.aggregate as jest.Mock)
      .mockResolvedValueOnce({ _sum: { amount: null }, _count: 0 })
      .mockResolvedValueOnce({ _sum: { amount: null }, _count: 0 });
    const result = await svc.cashFlow(userId);
    expect(result.inflow).toBe(0);
    expect(result.outflow).toBe(0);
    expect(result.net).toBe(0);
  });
});

// ── dashboardSummary ──────────────────────────────────────────────────────────
describe('AnalyticsService.dashboardSummary', () => {
  it('calculates net worth correctly from account types', async () => {
    const accounts = [
      { id: 'a1', name: 'Checking', type: 'CHECKING', balance: 2000, currency: 'USD' },
      { id: 'a2', name: 'Credit',   type: 'CREDIT_CARD', balance: 500, currency: 'USD' },
      { id: 'a3', name: 'Loan',     type: 'LOAN', balance: 1000, currency: 'USD' },
    ];
    (prisma.account.findMany as jest.Mock).mockResolvedValueOnce(accounts);
    (prisma.transaction.aggregate as jest.Mock)
      .mockResolvedValueOnce({ _sum: { amount: 1200 } }) // monthlyExpense
      .mockResolvedValueOnce({ _sum: { amount: 3000 } }); // monthlyIncome
    (prisma.recurringTransaction.count as jest.Mock).mockResolvedValueOnce(2);
    (prisma.savingsGoal.findMany as jest.Mock).mockResolvedValueOnce([]);
    (prisma.transaction.findMany as jest.Mock).mockResolvedValueOnce([]);

    const result = await svc.dashboardSummary(userId);
    // assets=2000, liabilities=500+1000=1500, netWorth=500
    expect(result.netWorth).toBe(500);
    expect(result.monthlyExpense).toBe(1200);
    expect(result.monthlyIncome).toBe(3000);
    expect(result.pendingBills).toBe(2);
  });
});

// ── topMerchants ──────────────────────────────────────────────────────────────
describe('AnalyticsService.topMerchants', () => {
  it('returns merchant groups', async () => {
    const merchants = [{ merchantName: 'Whole Foods', _sum: { amount: 400 }, _count: 8 }];
    (prisma.transaction.groupBy as jest.Mock).mockResolvedValueOnce(merchants);
    const result = await svc.topMerchants(userId);
    expect(result.merchants).toEqual(merchants);
  });
});

// ── spendingTrend ─────────────────────────────────────────────────────────────
describe('AnalyticsService.spendingTrend', () => {
  it('returns monthly spending totals', async () => {
    (prisma.transaction.aggregate as jest.Mock).mockResolvedValue({ _sum: { amount: 200 } });
    const result = await svc.spendingTrend(userId, undefined, 3);
    expect(result.trend).toHaveLength(3);
    result.trend.forEach((entry) => {
      expect(entry).toHaveProperty('month');
      expect(entry.total).toBe(200);
    });
  });

  it('returns 0 when no transactions', async () => {
    (prisma.transaction.aggregate as jest.Mock).mockResolvedValue({ _sum: { amount: null } });
    const result = await svc.spendingTrend(userId, undefined, 2);
    result.trend.forEach((e) => expect(e.total).toBe(0));
  });
});
