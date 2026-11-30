import { describe, expect, it, vi } from "vitest";

import {
  classifyDeploymentHistoryError,
  createDeploymentHistoryService,
  deploymentApplicationStatus,
  deploymentDurationMs,
  deploymentHistoryGroup,
  isDeploymentHistoryForbidden,
  isDeploymentInProgress,
  mapDeploymentHistoryPage,
  mapDeploymentHistoryRecord,
  matchesDeploymentHistoryFilter,
  mergeDeploymentHistoryPages,
  sortDeploymentEnvironments,
  type DeploymentHistoryRecord,
} from "../src";

/**
 * Deployment ledger read: one generated-SDK page in, one typed newest-first
 * window out. The tests pin the wire mapping (int64 totals stay decimal, ids
 * never pass through Number), the filter buckets the UI exposes, and the
 * failure kinds the page explains.
 */

function deployment(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    appId: "app-uuid-1",
    completedAt: "2026-01-01T00:02:00Z",
    createdAt: "2026-01-01T00:00:00Z",
    deploymentKind: "ARTIFACT_RELEASE",
    deploymentStatus: "LIVE",
    deploymentTarget: "WEB_NODE",
    environment: "production",
    id: "dep-1",
    releaseId: "rel-1",
    startedAt: "2026-01-01T00:00:00Z",
    strategy: "IMMEDIATE",
    version: "1.2.0",
    ...overrides,
  };
}

function record(overrides: Partial<DeploymentHistoryRecord> = {}): DeploymentHistoryRecord {
  return {
    environment: "production",
    id: "dep-1",
    status: "LIVE",
    version: "1.2.0",
    ...overrides,
  };
}

describe("deployment history mapping", () => {
  it("maps the wire page, keeps the decimal total, and sorts newest first", () => {
    const page = mapDeploymentHistoryPage(
      {
        items: [
          deployment({ id: "dep-old", startedAt: "2026-01-01T00:00:00Z" }),
          deployment({ id: "dep-new", startedAt: "2026-02-01T00:00:00Z" }),
        ],
        pageInfo: { hasMore: false, page: 2, pageSize: 50, totalItems: "41" },
      },
      1,
      100,
    );

    expect(page.items.map((item) => item.id)).toEqual(["dep-new", "dep-old"]);
    expect(page.pageInfo).toEqual({
      hasMore: false,
      page: 2,
      pageSize: 50,
      totalItems: 41,
    });
  });

  it("keeps unknown enums printable instead of dropping the row", () => {
    const mapped = mapDeploymentHistoryRecord(deployment({
      deploymentKind: "FUTURE_KIND",
      deploymentStatus: "FUTURE_STATUS",
      deploymentTarget: "FUTURE_TARGET",
      strategy: "FUTURE_STRATEGY",
    }));

    expect(mapped).toMatchObject({
      id: "dep-1",
      status: "UNKNOWN",
    });
    expect(mapped?.kind).toBeUndefined();
    expect(mapped?.target).toBeUndefined();
    expect(mapped?.strategy).toBeUndefined();
  });

  it("maps every field the expandable record prints", () => {
    const mapped = mapDeploymentHistoryRecord(deployment({
      percentage: 25,
      platformReviewRef: "review-1",
      platformTargetId: "target-1",
      rollbackFromDeploymentId: "dep-0",
      siteId: "site-1",
    }));

    expect(mapped).toMatchObject({
      appId: "app-uuid-1",
      completedAt: "2026-01-01T00:02:00Z",
      environment: "production",
      kind: "ARTIFACT_RELEASE",
      percentage: 25,
      platformReviewRef: "review-1",
      platformTargetId: "target-1",
      releaseId: "rel-1",
      rollbackFromDeploymentId: "dep-0",
      siteId: "site-1",
      startedAt: "2026-01-01T00:00:00Z",
      status: "LIVE",
      strategy: "IMMEDIATE",
      target: "WEB_NODE",
      version: "1.2.0",
    });
  });

  it("reads the application fact sheet without rounding the decimal id", async () => {
    const service = createDeploymentHistoryService({
      app: {
        retrieve: vi.fn(async () => ({
          appKind: "PC_WEB",
          appStatus: "ACTIVE",
          defaultEnvironment: "production",
          deployApplicationId: "410000000000000001",
          id: "app-uuid-1",
          latestReleaseTag: "v1.2.0",
          name: "Storefront",
          slug: "storefront",
        })),
      },
      deployment: { list: vi.fn() },
    });

    await expect(service.retrieveApplication("app-uuid-1")).resolves.toEqual({
      appKind: "PC_WEB",
      appStatus: "ACTIVE",
      defaultEnvironment: "production",
      deployApplicationId: "410000000000000001",
      id: "app-uuid-1",
      latestReleaseTag: "v1.2.0",
      name: "Storefront",
      slug: "storefront",
    });
  });

  it("passes the requested window to the generated SDK", async () => {
    const list = vi.fn(async () => ({
      items: [deployment()],
      pageInfo: { hasMore: true, page: 2, pageSize: 20, totalItems: "41" },
    }));
    const service = createDeploymentHistoryService({
      app: { retrieve: vi.fn() },
      deployment: { list },
    });

    const page = await service.list("app-uuid-1", { page: 2, pageSize: 20 });

    expect(list).toHaveBeenCalledWith("app-uuid-1", { page: 2, pageSize: 20 });
    expect(page.pageInfo.hasMore).toBe(true);
  });
});

describe("deployment history filtering", () => {
  it("assigns each record to exactly one status bucket", () => {
    expect(deploymentHistoryGroup(record({ status: "LIVE" }))).toBe("live");
    expect(deploymentHistoryGroup(record({ status: "DEGRADED" }))).toBe("live");
    expect(deploymentHistoryGroup(record({ status: "FAILED" }))).toBe("failed");
    expect(deploymentHistoryGroup(record({ status: "REJECTED" }))).toBe("failed");
    expect(deploymentHistoryGroup(record({ status: "IN_REVIEW" }))).toBe("in-progress");
    expect(deploymentHistoryGroup(record({ status: "ROLLED_BACK" }))).toBe("rolled-back");
    // A successful deployment that rolled another one back still belongs to the
    // rollback bucket: the operator's question is "which deployments were
    // rollbacks", not "what was the final status".
    expect(deploymentHistoryGroup(record({
      rollbackFromDeploymentId: "dep-0",
      status: "LIVE",
    }))).toBe("rolled-back");
    expect(deploymentHistoryGroup(record({
      rollbackFromDeploymentId: "dep-0",
      status: "FAILED",
    }))).toBe("failed");
    expect(deploymentHistoryGroup(record({ status: "UNKNOWN" }))).toBe("other");
  });

  it("matches filters and keeps the terminal statuses in the right buckets", () => {
    expect(matchesDeploymentHistoryFilter(record({ status: "LIVE" }), "all")).toBe(true);
    expect(matchesDeploymentHistoryFilter(record({ status: "LIVE" }), "live")).toBe(true);
    expect(matchesDeploymentHistoryFilter(record({ status: "LIVE" }), "failed")).toBe(false);
    expect(isDeploymentInProgress(record({ status: "APPROVED" }))).toBe(true);
    expect(isDeploymentInProgress(record({ status: "LIVE" }))).toBe(false);
  });
});

describe("deployment history merge and duration", () => {
  it("appends a later page without duplicating a shifted record", () => {
    const loaded = [record({ id: "dep-2" }), record({ id: "dep-1" })];
    const merged = mergeDeploymentHistoryPages(loaded, [
      record({ id: "dep-2" }),
      record({ id: "dep-3" }),
    ]);

    expect(merged.map((item) => item.id).sort()).toEqual(["dep-1", "dep-2", "dep-3"]);
    expect(merged).toHaveLength(3);
  });

  it("computes a finished duration and refuses a backwards clock", () => {
    expect(deploymentDurationMs(record({
      completedAt: "2026-01-01T00:02:30Z",
      startedAt: "2026-01-01T00:00:00Z",
    }))).toBe(150_000);
    expect(deploymentDurationMs(record({
      completedAt: "2026-01-01T00:00:00Z",
      startedAt: "2026-01-01T00:02:30Z",
    }))).toBeUndefined();
  });

  it("normalizes the application status vocabulary", () => {
    expect(deploymentApplicationStatus("active")).toBe("ACTIVE");
    expect(deploymentApplicationStatus("future")).toBe("UNKNOWN");
    expect(deploymentApplicationStatus(undefined)).toBe("UNKNOWN");
  });

  it("orders environment options by the promotion path, then custom names", () => {
    expect(sortDeploymentEnvironments(["production", "custom-b", "development", "test", "custom-a"]))
      .toEqual(["development", "test", "production", "custom-a", "custom-b"]);
  });
});

describe("deployment history failures", () => {
  it("normalizes transport statuses into the kinds the page explains", async () => {
    const forbidden = createDeploymentHistoryService({
      app: { retrieve: vi.fn() },
      deployment: {
        list: vi.fn(async () => {
          throw Object.assign(new Error("forbidden"), { status: 403 });
        }),
      },
    });

    await expect(forbidden.list("app-uuid-1")).rejects.toMatchObject({ kind: "forbidden" });
    expect(classifyDeploymentHistoryError({ status: 404 })).toBe("not-found");
    expect(isDeploymentHistoryForbidden({ status: 401 })).toBe(true);
    expect(classifyDeploymentHistoryError(new TypeError("Failed to fetch"))).toBe("unavailable");
  });
});
