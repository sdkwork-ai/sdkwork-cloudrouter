import { describe, expect, it, vi } from "vitest";

import {
  createAppStoreOperatorAnalyticsService,
  isAppStoreOperatorAnalyticsForbidden,
  type AppStoreOperatorAnalyticsTransport,
} from "../src/services/appstore-operator-analytics";

function createTransport() {
  const dashboardRetrieve = vi.fn(async () => ({
    item: { listingCount: 12, publisherCount: 4, pendingReviewCount: 2 },
  }));
  const searchRetrieve = vi.fn(async () => ({
    item: {
      trendingTerms: [
        { id: "t1", term: "notes", locale: "zh-CN", rank: 1, score: 0.93 },
      ],
      recentSearches: [
        { id: "s1", queryText: "notes", resultCount: 5, createdAt: "2026-01-01T00:00:00Z" },
      ],
    },
  }));

  const transport = {
    analytics: {
      appstore: {
        analytics: {
          operator: {
            dashboard: { retrieve: dashboardRetrieve },
            search: { retrieve: searchRetrieve },
          },
        },
      },
    },
  } as unknown as AppStoreOperatorAnalyticsTransport;

  return { transport, spies: { dashboardRetrieve, searchRetrieve } };
}

describe("app store operator analytics service", () => {
  it("maps the dashboard aggregate the backend reports", async () => {
    const { transport } = createTransport();
    const service = createAppStoreOperatorAnalyticsService(transport);

    const dashboard = await service.getDashboard();

    expect(dashboard).toEqual({
      listingCount: 12,
      publisherCount: 4,
      pendingReviewCount: 2,
    });
  });

  it("leaves an unreported dashboard count absent instead of zero", async () => {
    const { transport, spies } = createTransport();
    spies.dashboardRetrieve.mockResolvedValueOnce({ item: { listingCount: 3 } } as never);
    const service = createAppStoreOperatorAnalyticsService(transport);

    const dashboard = await service.getDashboard();

    expect(dashboard.listingCount).toBe(3);
    expect(dashboard.publisherCount).toBeUndefined();
    expect(dashboard.pendingReviewCount).toBeUndefined();
  });

  it("maps trending terms and recent searches", async () => {
    const { transport } = createTransport();
    const service = createAppStoreOperatorAnalyticsService(transport);

    const analytics = await service.getSearchAnalytics();

    expect(analytics.trendingTerms).toEqual([
      { term: "notes", rank: 1, score: 0.93, locale: "zh-CN" },
    ]);
    expect(analytics.recentSearches).toEqual([
      { queryText: "notes", resultCount: 5, createdAt: "2026-01-01T00:00:00Z" },
    ]);
  });

  it("forwards the search filter and the date range", async () => {
    const { transport, spies } = createTransport();
    const service = createAppStoreOperatorAnalyticsService(transport);

    await service.getSearchAnalytics({ query: " notes ", dateFrom: "2026-01-01" });

    expect(spies.searchRetrieve).toHaveBeenCalledWith({
      dateFrom: "2026-01-01",
      q: "notes",
    });
  });

  it("normalizes a forbidden transport failure", async () => {
    const { transport, spies } = createTransport();
    spies.dashboardRetrieve.mockRejectedValueOnce(
      Object.assign(new Error("forbidden"), { status: 403 }) as never,
    );
    const service = createAppStoreOperatorAnalyticsService(transport);

    try {
      await service.getDashboard();
      throw new Error("the forbidden failure must propagate");
    } catch (error) {
      expect(isAppStoreOperatorAnalyticsForbidden(error)).toBe(true);
    }
  });
});
