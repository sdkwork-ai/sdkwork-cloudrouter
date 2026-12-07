import { describe, expect, it, vi } from "vitest";

import {
  loadAppCenterAnalytics,
  type AppCenterAnalyticsDependencies,
} from "../src/services/app-center-analytics";

function createDeps(): AppCenterAnalyticsDependencies {
  const totals: Record<string, number> = {
    DRAFT: 2,
    PENDING_REVIEW: 4,
    PUBLISHED: 10,
    REJECTED: 1,
    DISABLED: 3,
  };
  return {
    analytics: {
      getDashboard: vi.fn(async () => ({
        listingCount: 20,
        publisherCount: 10,
        pendingReviewCount: 3,
      })),
      getSearchAnalytics: vi.fn(async () => ({
        trendingTerms: [{ term: "notes", rank: 1, score: 0.91 }],
        recentSearches: [{ queryText: "notes", resultCount: 4 }],
      })),
    },
    scaffolds: {
      list: vi.fn(async (query?: { status?: string }) => ({
        items: [],
        page: 1,
        pageSize: 1,
        total: query?.status ? totals[query.status] ?? 0 : 0,
        hasMore: false,
      })),
    } as unknown as AppCenterAnalyticsDependencies["scaffolds"],
    scaffoldAdmin: {
      listCategories: vi.fn(async () => [
        { id: "cat-1", categoryKey: "a", displayName: "A", sortOrder: 0, status: "ACTIVE" },
      ]),
    } as unknown as AppCenterAnalyticsDependencies["scaffoldAdmin"],
  };
}

describe("App Center analytics", () => {
  it("uses the backend aggregates and the filtered scaffold totals", async () => {
    const result = await loadAppCenterAnalytics(createDeps());

    expect(result.failures).toEqual([]);
    expect(result.snapshot.store).toEqual({
      listingCount: 20,
      publisherCount: 10,
      pendingReviewCount: 3,
    });
    expect(result.snapshot.scaffoldsByStatus).toEqual({
      DRAFT: 2,
      PENDING_REVIEW: 4,
      PUBLISHED: 10,
      REJECTED: 1,
      DISABLED: 3,
    });
    expect(result.snapshot.scaffoldsTotal).toBe(20);
    expect(result.snapshot.scaffoldCategoriesTotal).toBe(1);
    expect(result.snapshot.search.trendingTerms).toHaveLength(1);
    expect(result.snapshot.search.recentSearches).toHaveLength(1);
  });

  it("keeps a store count the backend did not report unknown", async () => {
    const deps = createDeps();
    deps.analytics.getDashboard = vi.fn(async () => ({ listingCount: 7 }));

    const result = await loadAppCenterAnalytics(deps);

    expect(result.snapshot.store.listingCount).toBe(7);
    expect(result.snapshot.store.publisherCount).toBeUndefined();
    expect(result.snapshot.store.pendingReviewCount).toBeUndefined();
  });

  it("keeps a scaffold total the backend did not report unknown", async () => {
    const deps = createDeps();
    deps.scaffolds.list = vi.fn(async () => ({
      items: [],
      page: 1,
      pageSize: 1,
      hasMore: false,
    })) as unknown as AppCenterAnalyticsDependencies["scaffolds"]["list"];

    const result = await loadAppCenterAnalytics(deps);

    expect(result.snapshot.scaffoldsByStatus.PUBLISHED).toBeUndefined();
    expect(result.snapshot.scaffoldsTotal).toBeUndefined();
  });

  it("degrades one failing source without blanking the snapshot", async () => {
    const deps = createDeps();
    deps.analytics.getDashboard = vi.fn(async () => {
      throw new Error("dashboard unavailable");
    });

    const result = await loadAppCenterAnalytics(deps);
    expect(result.snapshot.scaffoldsTotal).toBe(20);
    expect(result.snapshot.search.trendingTerms).toHaveLength(1);
    expect(result.failures.map((failure) => failure.source)).toEqual(["dashboard"]);
  });
});
