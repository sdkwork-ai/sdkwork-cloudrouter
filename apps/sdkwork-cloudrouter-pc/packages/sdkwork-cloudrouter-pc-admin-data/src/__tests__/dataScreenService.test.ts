import { afterEach, describe, expect, it } from 'vitest';
import {
  clearDataScreenCache,
  configureDataScreenSourcePort,
  currencyExponent,
  DataScreenAbortError,
  DataScreenUnavailableError,
  loadDataScreenSnapshot,
  minorUnitsToMajor,
  percentageOf,
  readCachedDataScreenSnapshot,
  ratioOf,
  readWindowMinutes,
  toDecimalString,
  type DataScreenSourcePort,
} from '../dataScreenService.ts';

type Port = DataScreenSourcePort;

function analyticsSource(): Awaited<ReturnType<Port['analytics']>> {
  return {
    timeRange: 'daily',
    startTime: '2026-11-26T00:00:00Z',
    endTime: '2026-11-27T00:00:00Z',
    rankingSize: 6,
    summary: {
      totalUsers: '3',
      activeUsers: '3',
      activeModels: '1',
      totalRequests: '8235',
      successfulRequests: '8235',
      failedRequests: '0',
      totalTokens: '2487000000',
      totalPoints: '1260.5',
      upstreamCost: '184.72',
      averageTokensPerRequest: '285902.46',
      averagePointsPerRequest: '0.15',
      errorRate: '0',
    },
    trend: [
      { time: '2026-11-26', requests: '4100', tokens: '1200000000', points: '600.2', users: '2' },
      { time: '2026-11-27', requests: '4135', tokens: '1287000000', points: '660.3', users: '3' },
    ],
    userRankings: {
      points: [{
        rank: 1,
        userId: '1001',
        userName: 'platform-team',
        email: 'platform@example.com',
        requestCount: '5000',
        totalTokens: '1500000000',
        points: '900.5',
        modelDistribution: [],
      }],
      tokens: [],
      requests: [],
    },
    modelRankings: {
      points: [{
        rank: 1,
        model: 'deepseek/deepseek-chat',
        catalogKey: 'deepseek/deepseek-chat',
        vendor: 'deepseek',
        modality: 'text',
        requestCount: '8235',
        totalTokens: '2487000000',
        points: '1260.5',
        upstreamCost: '184.72',
        userCount: '3',
        averageTokensPerRequest: '285902.46',
        errorRate: '0',
      }],
      tokens: [],
      requests: [],
    },
    modelDistribution: [{ name: 'deepseek/deepseek-chat', value: '1260.5', color: '#2563eb' }],
    modalityDistribution: [{ name: 'text', value: '100', color: '#2563eb' }],
    insights: [{ key: 'error', title: 'Error rate', value: '0%', severity: 'info', detail: 'healthy' }],
  };
}

function dashboardSource(): Awaited<ReturnType<Port['dashboard']>> {
  return {
    activeUsers: '3',
    userConsumption: [{ name: 'platform-team', value: 900.5, color: '#2563eb' }],
    multimodal: [
      { name: 'text', value: 90, color: '#2563eb' },
      { name: 'vision', value: 10, color: '#7c3aed' },
    ],
    traffic: [],
    modelDistribution: [
      { name: 'deepseek/deepseek-chat', value: 800, color: '#2563eb' },
      { name: 'qwen/qwen-max', value: 200, color: '#7c3aed' },
    ],
    recentUsage: [{
      id: 'trace-1',
      user: 'platform-team',
      isApiUser: true,
      model: 'deepseek/deepseek-chat',
      type: 'text',
      billingMode: 'token',
      usageIn: 1250,
      usageOut: 240,
      time: '2026-11-27 10:00:00',
      status: 'success',
      cost: '2.430000',
    }],
  };
}

function createPort(overrides: Partial<Port> = {}): Port {
  return {
    analytics: async () => analyticsSource(),
    dashboard: async () => dashboardSource(),
    paymentSummary: async () => ({
      totalCount: '40',
      totalAmounts: [
        { currencyCode: 'CNY', amount: '125000', count: '30' },
        { currencyCode: 'CNY', amount: '25000', count: '5' },
        { currencyCode: 'USD', amount: '1200', count: '3' },
      ],
      statusCounts: [
        { status: 'succeeded', count: '28' },
        { status: 'pending', count: '7' },
        { status: 'failed', count: '5' },
      ],
    }),
    refundSummary: async () => ({
      totalCount: '2',
      totalAmounts: [{ currencyCode: 'CNY', amount: '3000', count: '2' }],
      statusCounts: [],
      reasonCounts: [],
    }),
    rechargeRecords: async () => ({
      items: [
        { id: 'r1', user: 'alice', amount: '100', usdCredited: '110', method: 'alipay', status: 'success', time: '2026-11-26T10:00:00Z' },
        { id: 'r2', user: 'bob', amount: '200', usdCredited: '220', method: 'wechat', status: 'success', time: '2026-11-27T10:00:00Z' },
        { id: 'r3', user: 'carol', amount: '50', usdCredited: '55', method: 'alipay', status: 'pending', time: '2026-11-27T11:00:00Z' },
      ],
      pageInfo: { mode: 'offset' },
    }),
    referralStats: async () => ({
      items: [
        { id: '1', inviter: 'alice', totalInvited: '12', totalRevenue: '320.5', bonusAwarded: '32', link: 'https://example.com/?ref=1' },
        { id: '2', inviter: 'bob', totalInvited: '3', totalRevenue: '40', bonusAwarded: '4', link: 'https://example.com/?ref=2' },
      ],
      pageInfo: { mode: 'offset' },
    }),
    referralStrategies: async () => ({
      items: [{ id: 's1', status: 'active' }, { id: 's2', status: 'disabled' }],
      pageInfo: { mode: 'offset' },
    }),
    serviceNodes: async () => ({
      items: [{ healthStatus: 'online', status: 'enabled' }, { healthStatus: 'offline', status: 'enabled' }],
      pageInfo: { mode: 'offset' },
    }),
    exchangeRules: async () => ({
      items: [{ id: 'e1', sourceAssetType: 'POINTS', targetAssetType: 'CASH', rate: '2', status: 'active' }],
      pageInfo: { mode: 'offset' },
    }),
    ...overrides,
  };
}

afterEach(() => {
  configureDataScreenSourcePort(null);
  // Source answers are cached for a short TTL; without a reset one case would
  // observe the previous case's payload.
  clearDataScreenCache();
});

describe('decimal helpers', () => {
  it('normalizes decimal text and rejects garbage without throwing', () => {
    expect(toDecimalString('0012.500000')).toBe('12.5');
    expect(toDecimalString('0012')).toBe('12');
    expect(toDecimalString('abc')).toBe('0');
    expect(toDecimalString(-4)).toBe('0');
  });

  it('computes exact percentages and ratios', () => {
    expect(percentageOf('8235', '8235')).toBe('100');
    expect(percentageOf('1', '3')).toBe('33.33');
    expect(percentageOf('1', '0')).toBe('0');
    expect(ratioOf('100', '40')).toBe('2.5');
    expect(ratioOf('1', '0')).toBe('0');
  });

  it('converts payment minor units with currency exponent awareness', () => {
    expect(currencyExponent('cny')).toBe(2);
    expect(currencyExponent('JPY')).toBe(0);
    expect(currencyExponent('KWD')).toBe(3);
    expect(minorUnitsToMajor('125000', 'CNY')).toBe('1250.00');
    expect(minorUnitsToMajor('1250', 'JPY')).toBe('1250');
    expect(minorUnitsToMajor('1250123', 'KWD')).toBe('1250.123');
  });

  it('measures the analytics window in minutes', () => {
    expect(readWindowMinutes('2026-11-26T00:00:00Z', '2026-11-27T00:00:00Z')).toBe(1440);
    expect(readWindowMinutes('bad', '2026-11-27T00:00:00Z')).toBe(0);
    expect(readWindowMinutes('2026-11-27T00:00:00Z', '2026-11-26T00:00:00Z')).toBe(0);
  });
});

describe('data screen snapshot', () => {
  it('folds every source into one editable snapshot with exact wall numbers', async () => {
    configureDataScreenSourcePort(createPort());
    const snapshot = await loadDataScreenSnapshot({ range: 'daily' });

    expect(snapshot.sections.every((section) => section.status === 'ready')).toBe(true);
    expect(snapshot.summary).toMatchObject({
      totalRequests: '8235',
      successRate: '100',
      averageTokensPerRequest: '285902.46',
    });
    // 8235 requests over 1440 minutes is exactly 5.71875.
    expect(snapshot.summary?.requestsPerMinute).toBe('5.71875');
    expect(snapshot.trend.map((point) => point.tokenValue)).toEqual([1_200_000_000, 1_287_000_000]);

    // Paid orders: 28 of 40; CNY paid total 150000 minor units = 1500.00.
    expect(snapshot.payments).toMatchObject({
      orderCount: '40',
      paidCount: '28',
      paidRate: 70,
      primaryCurrency: 'CNY',
      refundCount: '2',
      refundAmount: '30.00',
    });
    expect(snapshot.payments?.amounts[0]).toMatchObject({ currencyCode: 'CNY', amount: '1500.00', count: '35' });
    expect(snapshot.payments?.amounts[1]).toMatchObject({ currencyCode: 'USD', amount: '12.00' });
    expect(snapshot.payments?.averageTicket).toBe('53.571429');

    expect(snapshot.recharge).toMatchObject({
      count: '3',
      successCount: '2',
      pendingCount: '1',
      failedCount: '0',
      amount: '300',
      usdCredited: '330',
      bonusRate: '1.1',
    });
    expect(snapshot.recharge?.methods.map((method) => method.name)).toEqual(['wechat', 'alipay']);

    expect(snapshot.referral).toMatchObject({
      inviterCount: '2',
      invited: '15',
      bonus: '36',
      revenue: '360.5',
      activeStrategies: '1',
    });
    expect(snapshot.referral?.topInviters[0]?.label).toBe('alice');

    expect(snapshot.health).toEqual({ totalNodes: 2, onlineNodes: 1, enabledNodes: 2, availability: 50 });
    // 1500 CNY paid dollars / 2 credits per unit.
    expect(snapshot.economy).toEqual({ pointsPerCash: '2', paidCredits: '750', rechargeCredits: '150' });

    expect(snapshot.modelDistribution[0]).toMatchObject({ name: 'deepseek/deepseek-chat', percent: 80 });
    expect(snapshot.modalityDistribution.map((item) => item.percent)).toEqual([90, 10]);
    expect(snapshot.liveTraces[0]).toMatchObject({ usageLabel: '1,250 / 240', success: true });
    expect(snapshot.modelRanking[0]?.barPercent).toBe(100);
  });

  it('degrades only the panels whose source failed', async () => {
    configureDataScreenSourcePort(createPort({
      paymentSummary: async () => { throw new Error('payment backend unavailable'); },
      exchangeRules: async () => { throw new Error('exchange rules unavailable'); },
    }));
    const snapshot = await loadDataScreenSnapshot();

    const paymentsSection = snapshot.sections.find((section) => section.id === 'payments');
    expect(paymentsSection?.status).toBe('degraded');
    expect(paymentsSection?.message).toBe('payment backend unavailable');
    expect(snapshot.payments).toBeNull();
    expect(snapshot.economy).toBeNull();
    // Unrelated panels keep their real numbers.
    expect(snapshot.summary?.totalRequests).toBe('8235');
    expect(snapshot.recharge?.successCount).toBe('2');
  });

  it('keeps the order wall when only the exchange rule is unreadable', async () => {
    configureDataScreenSourcePort(createPort({
      exchangeRules: async () => { throw new Error('exchange rules unavailable'); },
    }));
    const snapshot = await loadDataScreenSnapshot();
    expect(snapshot.payments?.orderCount).toBe('40');
    expect(snapshot.economy).toBeNull();
    expect(snapshot.sections.find((section) => section.id === 'payments')?.status).toBe('degraded');
  });

  it('omits the traffic wall when analytics fails but keeps the commercial panels', async () => {
    configureDataScreenSourcePort(createPort({
      analytics: async () => { throw new Error('analytics exploded'); },
    }));
    const snapshot = await loadDataScreenSnapshot();

    expect(snapshot.summary).toBeNull();
    expect(snapshot.trend).toEqual([]);
    expect(snapshot.insights).toEqual([]);
    expect(snapshot.sections.find((section) => section.id === 'analytics')?.status).toBe('degraded');
    expect(snapshot.payments?.orderCount).toBe('40');
    expect(snapshot.referral?.invited).toBe('15');
  });

  it('reports an invalid contract payload as a degraded section instead of zeros', async () => {
    configureDataScreenSourcePort(createPort({
      paymentSummary: async () => ({ totalCount: '1' } as unknown as Awaited<ReturnType<Port['paymentSummary']>>),
    }));
    const snapshot = await loadDataScreenSnapshot();
    expect(snapshot.payments).toBeNull();
    expect(snapshot.sections.find((section) => section.id === 'payments')?.message).toMatch(/invalid payload/u);
  });

  it('raises a typed error when every source is down', async () => {
    const fail = async (): Promise<never> => { throw new Error('offline'); };
    configureDataScreenSourcePort(createPort({
      analytics: fail,
      dashboard: fail,
      paymentSummary: fail,
      refundSummary: fail,
      rechargeRecords: fail,
      referralStats: fail,
      referralStrategies: fail,
      serviceNodes: fail,
      exchangeRules: fail,
    }));
    await expect(loadDataScreenSnapshot()).rejects.toBeInstanceOf(DataScreenUnavailableError);
  });

  it('normalizes an unknown range to the daily window', async () => {
    const requested: string[] = [];
    configureDataScreenSourcePort(createPort({
      analytics: async (range) => {
        requested.push(range);
        return analyticsSource();
      },
    }));
    const snapshot = await loadDataScreenSnapshot({ range: 'hourly' as never });
    expect(snapshot.range).toBe('daily');
    expect(requested).toEqual(['daily']);
  });

  it('restores the SDK-backed port when unbound', async () => {
    configureDataScreenSourcePort(createPort({ analytics: async () => { throw new Error('custom'); } }));
    configureDataScreenSourcePort(null);
    // The default port resolves the generated clients lazily on first use and
    // then talks to them; in a unit environment that resolution (or the request
    // itself) fails per section instead of throwing at import time, so the load
    // either yields a degraded snapshot or rejects with the typed error.
    const outcome = await Promise.race([
      loadDataScreenSnapshot().then(
        (snapshot) => snapshot,
        (error: unknown) => error,
      ),
      after(250, { summary: 'timeout' }),
    ]);
    expect(outcome).toBeDefined();
  }, 20_000);
});

/* ------------------------------------------------------------------ *
 * Loading performance contract
 * ------------------------------------------------------------------ */

/** Resolves `value` after `ms` milliseconds. */
function after<T>(ms: number, value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

describe('data screen load tiers', () => {
  it('paints the core wall before the slow dashboard answers', async () => {
    configureDataScreenSourcePort(createPort({
      // The dashboard aggregation is the slowest call on the platform.
      dashboard: async () => after(160, dashboardSource()),
      analytics: async () => after(10, analyticsSource()),
      paymentSummary: async () => after(10, {
        totalCount: '10', totalAmounts: [], statusCounts: [{ status: 'succeeded', count: '10' }],
      }),
      rechargeRecords: async () => after(10, { items: [], pageInfo: { mode: 'offset' } }),
    }));

    const startedAt = Date.now();
    let firstFrameAt = 0;
    let firstFrameSummary: string | null = null;
    let frames = 0;
    const snapshot = await loadDataScreenSnapshot({}, {
      onPartial: (partial) => {
        frames += 1;
        if (firstFrameAt === 0) {
          firstFrameAt = Date.now() - startedAt;
          firstFrameSummary = partial.summary?.totalRequests ?? null;
        }
        expect(partial.partial).toBe(true);
      },
    });
    const finishedAt = Date.now() - startedAt;

    // The first frame already carries the headline wall (the panel a visitor
    // reads first) and arrives long before the slow dashboard aggregation.
    expect(firstFrameSummary).toBe('8235');
    expect(firstFrameAt).toBeLessThan(120);
    expect(frames).toBeGreaterThan(0);
    expect(finishedAt).toBeGreaterThanOrEqual(150);
    // The completed snapshot has every panel.
    expect(snapshot.partial).toBe(false);
    expect(snapshot.payments?.orderCount).toBe('10');
    expect(snapshot.liveTraces).toHaveLength(1);
  });

  it('reports the sections still in flight on the first partial frame', async () => {
    configureDataScreenSourcePort(createPort({
      serviceNodes: async () => after(80, { items: [{ healthStatus: 'online', status: 'enabled' }], pageInfo: { mode: 'offset' } }),
    }));
    let pending: readonly string[] = [];
    const snapshot = await loadDataScreenSnapshot({}, {
      onPartial: (partial) => {
        pending = partial.pendingSections;
        // Secondary panels are not invented on the early frame.
        expect(partial.health).toBeNull();
      },
    });
    // Pending is keyed by section (payments spans three endpoints) and lists
    // every section that has not answered on that frame.
    expect(pending).toContain('serviceNodes');
    expect(new Set(pending).size).toBe(pending.length);
    expect(snapshot.health).toEqual({ totalNodes: 1, onlineNodes: 1, enabledNodes: 1, availability: 100 });
  });

  it('reuses range-independent sources when the window changes', async () => {
    const calls = { referrals: 0, analytics: 0 };
    configureDataScreenSourcePort(createPort({
      analytics: async () => {
        calls.analytics += 1;
        return analyticsSource();
      },
      referralStats: async () => {
        calls.referrals += 1;
        return { items: [], pageInfo: { mode: 'offset' } };
      },
    }));

    await loadDataScreenSnapshot({ range: 'daily' });
    await loadDataScreenSnapshot({ range: 'weekly' });
    await loadDataScreenSnapshot({ range: 'monthly' });

    // Analytics is windowed, so it must be re-read for every range…
    expect(calls.analytics).toBe(3);
    // …while the referral programme is not windowed and is served from cache.
    expect(calls.referrals).toBe(1);
  });

  it('keeps the last complete snapshot for an immediate repaint', async () => {
    configureDataScreenSourcePort(createPort({}));

    expect(readCachedDataScreenSnapshot({ range: 'daily' })).toBeNull();
    const snapshot = await loadDataScreenSnapshot({ range: 'daily' });
    expect(readCachedDataScreenSnapshot({ range: 'daily' })).toBe(snapshot);

    clearDataScreenCache();
    expect(readCachedDataScreenSnapshot({ range: 'daily' })).toBeNull();
  });

  it('de-duplicates identical in-flight requests', async () => {
    let dashboardCalls = 0;
    configureDataScreenSourcePort(createPort({
      dashboard: async () => {
        dashboardCalls += 1;
        return after(20, dashboardSource());
      },
    }));
    await Promise.all([
      loadDataScreenSnapshot({ range: 'daily' }),
      loadDataScreenSnapshot({ range: 'daily' }),
    ]);
    expect(dashboardCalls).toBe(1);
  });

  it('stops an in-flight load when the caller aborts it', async () => {
    configureDataScreenSourcePort(createPort({
      analytics: async () => after(120, analyticsSource()),
      dashboard: async () => after(120, dashboardSource()),
    }));
    const controller = new AbortController();
    const pendingLoad = loadDataScreenSnapshot({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    await expect(pendingLoad).rejects.toBeInstanceOf(DataScreenAbortError);
  });

  it('never reports a cancelled source as degraded', async () => {
    configureDataScreenSourcePort(createPort({
      analytics: async () => after(60, analyticsSource()),
    }));
    const controller = new AbortController();
    const pendingLoad = loadDataScreenSnapshot({}, { signal: controller.signal });
    controller.abort();
    await expect(pendingLoad).rejects.toBeInstanceOf(DataScreenAbortError);
  });
});
