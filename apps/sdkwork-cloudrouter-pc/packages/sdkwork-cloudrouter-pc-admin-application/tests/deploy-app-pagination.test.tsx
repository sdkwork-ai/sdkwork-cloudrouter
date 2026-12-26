/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { SdkworkI18nProvider } from "@sdkwork/i18n-pc-react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApplicationManagementPage } from "../src";
import type {
  ApplicationCatalogContext,
  ApplicationCatalogPage,
  ApplicationGroupId,
  ApplicationRecord,
} from "../src";

/**
 * App Center list layout: the ownership filter shares the search box's header
 * row, and the list total lives in the footer pagination bar whose page window
 * is requested from the server rather than sliced out of a downloaded array.
 */

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function deployRow(id: string, name: string): ApplicationRecord {
  return {
    environment: "production",
    groupId: "deploy",
    id,
    kind: "PC_WEB",
    name,
    organizationId: "0",
    ownershipScope: "TENANT",
    reference: id,
    status: "ACTIVE",
  };
}

function deployPage(page: number, overrides: Partial<ApplicationCatalogPage["pageInfo"]> = {}): ApplicationCatalogPage {
  return {
    items: [deployRow("deploy-1", "Storefront"), deployRow("deploy-2", "Tenant Console")],
    pageInfo: { hasMore: false, page, pageSize: 20, totalItems: 14, ...overrides },
  };
}

function createLoaders(result: ApplicationCatalogPage | readonly ApplicationRecord[] = deployPage(1)) {
  return {
    "app-store": vi.fn().mockResolvedValue([{ groupId: "app-store", id: "lib-1", name: "birdcoder" }]),
    deploy: vi.fn().mockResolvedValue(result),
    iam: vi.fn().mockResolvedValue([]),
  } satisfies Partial<Record<ApplicationGroupId, () => Promise<unknown>>>;
}

const resolveContext = vi.fn().mockResolvedValue({
  tenantId: "tenant-1",
  tenantName: "Acme",
} satisfies ApplicationCatalogContext);

function renderPage(
  loaders: ReturnType<typeof createLoaders>,
  options: { activeView?: "deploy" } = {},
) {
  return render(
    <SdkworkI18nProvider locale="zh-CN">
      <MemoryRouter initialEntries={["/admin/applications/deploy"]}>
        <ApplicationManagementPage
          activeView={options.activeView}
          backTo="/admin"
          loaders={loaders as never}
          loadOrganizations={() => Promise.resolve([])}
          resolveContext={resolveContext}
          tenantId="tenant-1"
        />
      </MemoryRouter>
    </SdkworkI18nProvider>,
  );
}

function lastDeployQuery(loaders: ReturnType<typeof createLoaders>): Record<string, unknown> {
  const calls = loaders.deploy.mock.calls;
  return (calls[calls.length - 1]?.[1] ?? {}) as Record<string, unknown>;
}

describe("application list header row", () => {
  it("puts the ownership filter on the search box's row", async () => {
    const loaders = createLoaders();
    renderPage(loaders, { activeView: "deploy" });

    await screen.findByText("Storefront");
    const toolbar = document.querySelector("[data-app-center-toolbar]");
    expect(toolbar).not.toBeNull();
    expect(toolbar?.querySelector("input")).not.toBeNull();
    expect(toolbar?.querySelector('select[aria-label="归属"]')).not.toBeNull();
  });

  it("renders the category tabs inside the list header instead of a side rail", async () => {
    const loaders = createLoaders();
    renderPage(loaders, { activeView: "deploy" });

    await screen.findByText("Storefront");
    const toolbar = document.querySelector("[data-app-center-toolbar]");
    const tabStrip = document.querySelector("[data-application-center-header-tabs]");
    const tabs = document.querySelector("[data-deploy-category-tabs]");
    const header = tabStrip?.closest("header");
    expect(header).not.toBeNull();
    expect(document.querySelector("[data-deploy-category-rail]")).toBeNull();
    expect(tabStrip).not.toBeNull();
    expect(tabStrip?.contains(tabs as Node)).toBe(true);
    expect(toolbar?.contains(tabs as Node)).toBe(false);
    // The header strip is the horizontal tab list of the application categories.
    expect(tabs?.querySelectorAll('[role="tab"]').length).toBe(9);
    // Selected navigation icons render the filled variant and the rest outline.
    const selectedIcon = tabs?.querySelector('[data-deploy-category="all"] svg');
    const inactiveIcon = tabs?.querySelector('[data-deploy-category="h5"] svg');
    expect(selectedIcon?.getAttribute("data-icon-state")).toBe("filled");
    expect(selectedIcon?.getAttribute("fill")).toBe("currentColor");
    expect(inactiveIcon?.getAttribute("data-icon-state")).toBe("outline");
    expect(inactiveIcon?.getAttribute("fill")).toBe("none");
  });
});

describe("application list footer pagination", () => {
  it("prints the server total in the footer instead of above the table", async () => {
    const loaders = createLoaders();
    renderPage(loaders, { activeView: "deploy" });

    await screen.findByText("Storefront");
    const count = document.querySelector("[data-app-center-count]");
    const footer = document.querySelector('[data-sdk-region="data-table-footer"]');
    expect(count).not.toBeNull();
    expect(count?.textContent).toBe("共 14 个应用");
    expect(footer?.contains(count)).toBe(true);
  });

  it("requests the next page from the server instead of slicing the loaded rows", async () => {
    const loaders = createLoaders(deployPage(1, { hasMore: true, totalItems: 45 }));
    renderPage(loaders, { activeView: "deploy" });

    await screen.findByText("Storefront");
    expect(lastDeployQuery(loaders)).toMatchObject({ page: 1, pageSize: 20 });

    fireEvent.click(screen.getByRole("button", { name: "下一页" }));

    await waitFor(() => expect(lastDeployQuery(loaders)).toMatchObject({ page: 2, pageSize: 20 }));
    // One window per request: the page request carries the filter and no array.
    expect(loaders.deploy).toHaveBeenCalledTimes(2);
  });

  it("returns to the first page when the page size or the filter changes", async () => {
    const loaders = createLoaders(deployPage(1, { hasMore: true, totalItems: 45 }));
    renderPage(loaders, { activeView: "deploy" });

    await screen.findByText("Storefront");
    fireEvent.click(screen.getByRole("button", { name: "下一页" }));
    await waitFor(() => expect(lastDeployQuery(loaders)).toMatchObject({ page: 2 }));

    fireEvent.change(screen.getByLabelText("归属"), { target: { value: "TENANT" } });
    await waitFor(() => expect(lastDeployQuery(loaders)).toMatchObject({
      deploy: expect.objectContaining({ ownership: "TENANT" }),
      page: 1,
    }));

    fireEvent.change(screen.getByRole("combobox", { name: "每页" }), { target: { value: "50" } });
    await waitFor(() => expect(lastDeployQuery(loaders)).toMatchObject({ page: 1, pageSize: 50 }));
  });

  it("forwards the search term as a server facet", async () => {
    const loaders = createLoaders();
    renderPage(loaders, { activeView: "deploy" });

    await screen.findByText("Storefront");
    fireEvent.change(screen.getByPlaceholderText("搜索应用名称、标识、域名或应用ID"), { target: { value: "store" } });

    await waitFor(() => expect(lastDeployQuery(loaders)).toMatchObject({ keyword: "store", page: 1 }));
  });

  it("shows the cursor page bar for the store group instead of a load-more footer", async () => {
    const loaders = createLoaders();
    renderPage(loaders);

    await screen.findByText("Storefront");
    fireEvent.click(document.querySelector('[data-application-group="app-store"]') as Element);

    await screen.findByText("birdcoder");
    // The store catalogue reports no total, so the footer prints how many rows
    // are loaded and pages with Previous/Next driven by `nextCursor`/`hasMore`.
    expect(document.querySelector("[data-app-center-count]")?.textContent).toBe("已加载 1 条");
    expect(screen.getByText("第 1 页")).toBeTruthy();
    const next = screen.getByRole("button", { name: "下一页" }) as HTMLButtonElement;
    expect(next.disabled).toBe(true);
    expect((screen.getByRole("button", { name: "上一页" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
