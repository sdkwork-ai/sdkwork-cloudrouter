// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

const dashboardRetrieve = vi.fn();
const analyticsRetrieve = vi.fn();

vi.mock('@sdkwork/cloudroutes-pc-commons/runtime', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    loadStoredAppSessionToken: () => ({ sessionId: 'session-dashboard-test' }),
    getCloudRouterBackendSdkClient: () => ({
      system: {
        dashboard: { admin: { overview: { retrieve: dashboardRetrieve } } },
        analytics: { admin: { overview: { retrieve: analyticsRetrieve } } },
      },
    }),
  };
});

const { AdminDashboardService, clearDashboardDataCache } = await import('./dashboardService');

const OVERVIEW = {
  activeUsers: 3,
  userConsumption: [{ name: 'owner-a', value: 12, color: '#2563eb' }],
  multimodal: [
    { name: 'Text', value: 9, color: '#2563eb' },
    { name: 'Vision', value: 4, color: '#7c3aed' },
  ],
  traffic: [{ time: '2026-07-20', tokens: 10, requests: 1, cost: 0.5 }],
  modelDistribution: [{ name: 'model-a', value: 7, color: '#16a34a' }],
  recentUsage: [
    {
      id: 'trace-1',
      user: 'owner-a',
      isApiUser: true,
      model: 'model-a',
      type: 'text',
      billingMode: 'usage',
      usageIn: 10,
      usageOut: 5,
      usageCount: 1,
      time: '2026-07-20 10:00:00',
      status: 'success',
      cost: '0.500000',
    },
  ],
};

const ANALYTICS = {
  summary: {
    totalUsers: '56',
    activeUsers: '23',
    activeModels: '7',
    totalRequests: '1234',
    successfulRequests: '1204',
    failedRequests: '30',
    totalTokens: '1500000',
    totalPoints: '1234567000',
    upstreamCost: '98.7',
    averageTokensPerRequest: '1215.56',
    averagePointsPerRequest: '1234000',
    errorRate: '2.5',
  },
  trend: [{ time: '2026-07-20', requests: '4', tokens: '1500', points: '34500000' }],
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

describe('AdminDashboardService.fetchDashboardData', () => {
  beforeEach(() => {
    clearDashboardDataCache();
    dashboardRetrieve.mockReset();
    analyticsRetrieve.mockReset();
  });

  it('dispatches both read models before resolving either response', async () => {
    const overview = deferred<typeof OVERVIEW>();
    const analytics = deferred<typeof ANALYTICS>();
    dashboardRetrieve.mockReturnValue(overview.promise);
    analyticsRetrieve.mockReturnValue(analytics.promise);

    const snapshot = AdminDashboardService.fetchDashboardData();

    // Both requests must already be in flight while neither has answered; a
    // serial implementation would still be waiting on the overview here.
    expect(dashboardRetrieve).toHaveBeenCalledTimes(1);
    expect(analyticsRetrieve).toHaveBeenCalledTimes(1);

    overview.resolve(OVERVIEW);
    analytics.resolve(ANALYTICS);

    const data = await snapshot;
    expect(data.activeUsers).toBe(3);
    expect(data.traffic).toHaveLength(1);
    expect(data.traffic[0]).toMatchObject({ time: '2026-07-20', chartTokens: 1_500, chartPoints: 34_500_000 });
    expect(data.summaryCards).toHaveLength(8);
    expect(data.recentUsage).toHaveLength(1);
  });

  it('shares one in-flight load between concurrent mounts', async () => {
    const overview = deferred<typeof OVERVIEW>();
    const analytics = deferred<typeof ANALYTICS>();
    dashboardRetrieve.mockReturnValue(overview.promise);
    analyticsRetrieve.mockReturnValue(analytics.promise);

    const first = AdminDashboardService.fetchDashboardData();
    const second = AdminDashboardService.fetchDashboardData();

    expect(dashboardRetrieve).toHaveBeenCalledTimes(1);
    expect(analyticsRetrieve).toHaveBeenCalledTimes(1);

    overview.resolve(OVERVIEW);
    analytics.resolve(ANALYTICS);
    const [firstSnapshot, secondSnapshot] = await Promise.all([first, second]);

    expect(secondSnapshot).toBe(firstSnapshot);
  });

  it('serves the next mount from the resolved snapshot', async () => {
    dashboardRetrieve.mockResolvedValue(OVERVIEW);
    analyticsRetrieve.mockResolvedValue(ANALYTICS);

    await AdminDashboardService.fetchDashboardData();
    await AdminDashboardService.fetchDashboardData();

    expect(dashboardRetrieve).toHaveBeenCalledTimes(1);
    expect(analyticsRetrieve).toHaveBeenCalledTimes(1);
  });

  it('bypasses the client snapshot when the caller forces a refresh', async () => {
    dashboardRetrieve.mockResolvedValue(OVERVIEW);
    analyticsRetrieve.mockResolvedValue(ANALYTICS);

    await AdminDashboardService.fetchDashboardData();
    await AdminDashboardService.fetchDashboardData(undefined, { forceRefresh: true });

    expect(dashboardRetrieve).toHaveBeenCalledTimes(2);
    expect(analyticsRetrieve).toHaveBeenCalledTimes(2);
  });

  it('surfaces the analytics failure through the single snapshot error', async () => {
    dashboardRetrieve.mockResolvedValue(OVERVIEW);
    analyticsRetrieve.mockRejectedValue(new Error('analytics unavailable'));

    await expect(AdminDashboardService.fetchDashboardData()).rejects.toThrow('analytics unavailable');
  });

  it('surfaces the overview failure without waiting on a stuck analytics call', async () => {
    dashboardRetrieve.mockRejectedValue(new Error('overview unavailable'));
    // Never settles: the overview failure alone must still reject.
    analyticsRetrieve.mockReturnValue(new Promise(() => {}));

    await expect(AdminDashboardService.fetchDashboardData()).rejects.toThrow('overview unavailable');
  });
});
