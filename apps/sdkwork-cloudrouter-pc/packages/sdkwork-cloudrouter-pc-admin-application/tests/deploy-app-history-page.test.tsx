/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SdkworkI18nProvider } from "@sdkwork/i18n-pc-react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DeployApplicationHistoryPage, type DeploymentHistoryPage as HistoryPage, type DeploymentHistoryRecord, type DeploymentHistoryService } from "../src";
import { zh } from "../src/i18n/zh-CN/iam/application/catalog";

/**
 * Deployment history page: the summary is a fact sheet, the ledger is a
 * newest-first table whose rows disclose the complete record, and the filters
 * state which loaded window they cover.
 */

const copy = zh.deploymentHistory;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function record(overrides: Partial<DeploymentHistoryRecord> = {}): DeploymentHistoryRecord {
  return {
    environment: "production",
    id: "dep-1",
    kind: "ARTIFACT_RELEASE",
    status: "LIVE",
    target: "WEB_NODE",
    version: "v1.2.0",
    ...overrides,
  };
}

function historyPage(
  items: readonly DeploymentHistoryRecord[],
  overrides: Partial<HistoryPage["pageInfo"]> = {},
): HistoryPage {
  return {
    items,
    pageInfo: {
      hasMore: false,
      page: 1,
      pageSize: 100,
      totalItems: items.length,
      ...overrides,
    },
  };
}

function createService(pages: Record<number, HistoryPage>): DeploymentHistoryService {
  return {
    retrieveApplication: vi.fn(async () => ({
      appKind: "PC_WEB",
      appStatus: "ACTIVE",
      defaultEnvironment: "production",
      deployApplicationId: "410000000000000001",
      id: "app-1",
      latestReleaseTag: "release-2026.02",
      name: "Storefront",
      slug: "storefront",
    })),
    list: vi.fn(async (_appId: string, query?: { page?: number }) =>
      pages[query?.page ?? 1] ?? historyPage([])),
  };
}

function renderPage(service: DeploymentHistoryService, appId = "app-1") {
  return render(
    <SdkworkI18nProvider locale="zh-CN">
      <DeployApplicationHistoryPage appId={appId} service={service} />
    </SdkworkI18nProvider>,
  );
}

describe("deployment history page", () => {
  it("renders the application fact sheet and the ledger summary", async () => {
    const service = createService({
      1: historyPage([
        record({ id: "dep-live", startedAt: "2026-02-01T10:00:00Z", status: "LIVE" }),
        record({
          id: "dep-failed",
          startedAt: "2026-01-01T10:00:00Z",
          status: "FAILED",
          version: "v1.1.0",
        }),
      ]),
    });
    renderPage(service);

    await screen.findByText(/Storefront · 应用ID 410000000000000001/);
    expect(screen.getByText("部署总次数").parentElement?.textContent).toContain("2");
    expect(screen.getByText("最新发布").parentElement?.textContent).toContain("release-2026.02");
    // The status label appears both in the filter chip and in the row badge.
    expect(screen.getAllByText("已上线").length).toBeGreaterThan(0);
    expect(screen.getAllByText("部署失败").length).toBeGreaterThan(0);
    expect(service.retrieveApplication).toHaveBeenCalledWith("app-1");
    expect(service.list).toHaveBeenCalledWith("app-1", { page: 1, pageSize: 100 });
  });

  it("filters the loaded window by status and shows the matching count", async () => {
    const service = createService({
      1: historyPage([
        record({ id: "dep-live", status: "LIVE", version: "v1.2.0" }),
        record({ id: "dep-failed", status: "FAILED", version: "v1.1.0" }),
        record({ id: "dep-rollback", status: "ROLLED_BACK", version: "v1.0.0" }),
      ]),
    });
    renderPage(service);

    await screen.findByText("v1.2.0");
    fireEvent.mouseDown(screen.getByRole("tab", { name: /失败/ }));

    await waitFor(() => expect(screen.queryByText("v1.2.0")).toBeNull());
    expect(screen.getByText("v1.1.0")).toBeTruthy();
    expect(screen.getByRole("tab", { name: /失败/ }).textContent).toContain("1");
  });

  it("searches versions and identifiers in the loaded records", async () => {
    const service = createService({
      1: historyPage([
        record({ id: "dep-live", version: "v1.2.0" }),
        record({ id: "dep-failed", status: "FAILED", version: "v0.9.0" }),
      ]),
    });
    renderPage(service);

    await screen.findByText("v1.2.0");
    fireEvent.change(screen.getByPlaceholderText(copy.searchPlaceholder), {
      target: { value: "0.9.0" },
    });

    await waitFor(() => expect(screen.queryByText("v1.2.0")).toBeNull());
    expect(screen.getByText("v0.9.0")).toBeTruthy();
  });

  it("discloses the complete deployment record from a row", async () => {
    const service = createService({
      1: historyPage([
        record({
          completedAt: "2026-02-01T10:02:00Z",
          id: "dep-410000000000000009",
          releaseId: "release-abc",
          rollbackFromDeploymentId: "dep-previous",
          startedAt: "2026-02-01T10:00:00Z",
        }),
      ]),
    });
    renderPage(service);

    await screen.findByText("v1.2.0");
    const row = screen.getByText("v1.2.0").closest("tr");
    expect(row).not.toBeNull();
    fireEvent.click(row as Element);

    const detail = document.querySelector("[data-deployment-history-detail]");
    expect(detail).not.toBeNull();
    expect(detail?.textContent).toContain("dep-410000000000000009");
    expect(detail?.textContent).toContain("release-abc");
    expect(detail?.textContent).toContain("dep-previous");
    expect(detail?.textContent).toContain("2 分 0 秒");
  });

  it("appends the next server page and reports the loaded window", async () => {
    const service = createService({
      1: historyPage([
        record({ id: "dep-1", version: "v1.2.0" }),
      ], { hasMore: true, totalItems: 2 }),
      2: historyPage([
        record({ id: "dep-1", version: "v1.2.0" }),
        record({ id: "dep-2", status: "FAILED", version: "v1.1.0" }),
      ], { page: 2, totalItems: 2 }),
    });
    renderPage(service);

    await screen.findByText("v1.2.0");
    fireEvent.click(screen.getByRole("button", { name: copy.footer.loadMore }));

    await screen.findByText("v1.1.0");
    expect(service.list).toHaveBeenCalledWith("app-1", { page: 2, pageSize: 100 });
    // The overlapping row is not duplicated by the shifted offset window.
    expect(screen.getAllByText("v1.2.0")).toHaveLength(1);
    expect(document.querySelector("[data-app-center-count]")?.textContent).toContain("已加载全部记录");
  });

  it("explains a forbidden ledger instead of showing an empty table", async () => {
    const service: DeploymentHistoryService = {
      retrieveApplication: vi.fn(async () => ({
        id: "app-1",
        name: "Storefront",
      })),
      list: vi.fn(async () => {
        throw Object.assign(new Error("forbidden"), { status: 403 });
      }),
    };
    renderPage(service);

    await screen.findByText(copy.loadErrorForbidden);
    expect(screen.queryByText(copy.emptyTitle)).toBeNull();
  });

  it("shows the empty state for an application with no deployments", async () => {
    const service = createService({ 1: historyPage([]) });
    renderPage(service);

    await screen.findByText(copy.emptyTitle);
    expect(screen.getByText(copy.emptyDescription)).toBeTruthy();
  });
});
