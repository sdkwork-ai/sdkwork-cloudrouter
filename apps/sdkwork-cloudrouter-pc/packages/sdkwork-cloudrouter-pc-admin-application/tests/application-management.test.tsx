/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { SdkworkI18nProvider } from "@sdkwork/i18n-pc-react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApplicationManagementPage } from "../src";
import type {
  ApplicationCatalogContext,
  ApplicationCatalogView,
  ApplicationGroupId,
  ApplicationRecord,
  AppStoreListingService,
} from "../src";
import type { AppDownloadProfileService } from "../src/services/app-download-profile";

/**
 * Unified application management regression.
 *
 * The page groups one owner's applications per platform (IAM / Deploy / App
 * Store), keeps their identifiers and lifecycle words intact, and never
 * mislabels tenant-level App Store rows as organization apps.
 */

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

/** Prints the active location so a navigation assertion reads one element. */
function RouteProbe() {
  const location = useLocation();
  return <div>{`application-detail:${location.pathname}${location.search}`}</div>;
}

const iamApplication: ApplicationRecord = {
  domain: "console.example.com",
  environment: "prod",
  groupId: "iam",
  id: "iam-1",
  kind: "pc",
  name: "Console",
  reference: "app-console",
  status: "enabled",
  updatedAt: "2026-01-01T00:00:00Z",
};

const deployApplication: ApplicationRecord = {
  deployApplicationId: "410000000000000001",
  environment: "production",
  groupId: "deploy",
  id: "deploy-1",
  kind: "WEB",
  name: "Storefront",
  organizationId: "org-1",
  reference: "storefront",
  status: "ACTIVE",
};

const appStoreApplication: ApplicationRecord = {
  groupId: "app-store",
  id: "library-1",
  kind: "DESKTOP_WINDOWS",
  name: "sdkwork-birdcoder",
  status: "installed",
  version: "1.2.0",
};

function createLoaders() {
  return {
    "app-store": vi.fn().mockResolvedValue([appStoreApplication]),
    deploy: vi.fn().mockResolvedValue([deployApplication]),
    iam: vi.fn().mockResolvedValue([iamApplication]),
  } satisfies Partial<Record<ApplicationGroupId, () => Promise<readonly ApplicationRecord[]>>>;
}

function createListingService(): AppStoreListingService {
  return {
    list: vi.fn(),
    updateStatus: vi.fn().mockResolvedValue(undefined),
    updateVisibility: vi.fn().mockResolvedValue(undefined),
    getListing: vi.fn().mockResolvedValue(undefined),
  };
}

function renderPage(props: {
  activeView?: ApplicationCatalogView;
  organizationId?: string;
  tenantId?: string;
  issueToken?: ReturnType<typeof vi.fn>;
  correctKind?: ((appId: string, kind: string) => Promise<void>) | ReturnType<typeof vi.fn>;
  listingService?: AppStoreListingService;
  downloadProfileService?: AppDownloadProfileService;
  permissionScope?: readonly string[];
  showViewNav?: boolean;
  loaders: ReturnType<typeof createLoaders>;
  resolveContext: (input: { organizationId?: string; tenantId?: string }) => Promise<ApplicationCatalogContext>;
}) {
  return render(
    <SdkworkI18nProvider locale="zh-CN">
      <MemoryRouter>
        <Routes>
          <Route
            element={(
              <ApplicationManagementPage
                activeView={props.activeView}
                backTo="/admin/iam/tenants"
                correctKind={props.correctKind as never}
                downloadProfileService={props.downloadProfileService}
                issueToken={props.issueToken as never}
                listingService={props.listingService}
                loaders={props.loaders}
                organizationId={props.organizationId}
                permissionScope={props.permissionScope}
                resolveContext={props.resolveContext}
                showViewNav={props.showViewNav}
                tenantId={props.tenantId}
              />
            )}
            path="*"
          />
        </Routes>
        <RouteProbe />
      </MemoryRouter>
    </SdkworkI18nProvider>,
  );
}

function clickGroup(groupId: ApplicationGroupId): void {
  const element = document.querySelector(`[data-application-group="${groupId}"]`);
  expect(element).not.toBeNull();
  fireEvent.click(element as Element);
}

function openAppConfigMenu(): void {
  const trigger = screen.getAllByRole("button", { name: "应用配置" })[0];
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: "mouse" });
  fireEvent.click(trigger);
}

/** Open the config menu of the first row in the currently active group. */
function openFirstAppConfigMenu(): void {
  openAppConfigMenu();
}

function expectText(text: string): void {
  expect(screen.queryAllByText(text).length).toBeGreaterThan(0);
}

describe("application management page", () => {
  it("groups the tenant applications by platform and shows the deployment group first", async () => {
    const loaders = createLoaders();
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({ loaders, resolveContext, tenantId: "tenant-1" });

    expect((await screen.findAllByText("Storefront")).length).toBeGreaterThan(0);
    expectText("应用管理");
    expect(screen.getByText(/Acme/)).toBeTruthy();
    expect(loaders.deploy).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: "tenant-1" }),
      expect.objectContaining({
        deploy: expect.objectContaining({ category: "all", ownership: "all" }),
      }),
    );
    // The IAM view is retired: an installation is reviewed through the
    // deployment application it belongs to.
    expect(loaders.iam).not.toHaveBeenCalled();
  });

  it("prints each deploy application's snowflake id exactly as the wire carried it", async () => {
    const loaders = createLoaders();
    // 2^53 + 1: the first integer an IEEE-754 double cannot represent. A page
    // that read the id through `Number` would print 9007199254740992 instead.
    loaders.deploy.mockResolvedValue([
      { ...deployApplication, deployApplicationId: "9007199254740993" },
    ]);
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({ loaders, resolveContext, tenantId: "tenant-1" });

    await screen.findAllByText("Storefront");
    expect(screen.getByRole("columnheader", { name: "应用ID" })).toBeTruthy();
    expectText("9007199254740993");
    expect(screen.queryAllByText("9007199254740992").length).toBe(0);
  });

  it("switches to the App Store group without mixing its rows", async () => {
    const loaders = createLoaders();
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({ loaders, resolveContext, tenantId: "tenant-1" });

    await screen.findAllByText("Storefront");
    // The deployment row is organization-scoped, so the scope tag belongs to it.
    expectText("组织级");

    clickGroup("app-store");
    expect((await screen.findAllByText("sdkwork-birdcoder")).length).toBeGreaterThan(0);
    expect(screen.queryAllByText("Storefront").length).toBe(0);
    expectText("1.2.0");
  });

  it("searches the deploy group on the server instead of trimming the loaded page", async () => {
    const loaders = createLoaders();
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({ loaders, resolveContext, tenantId: "tenant-1" });

    await screen.findAllByText("Storefront");
    loaders.deploy.mockResolvedValue([{ ...deployApplication, id: "deploy-2", name: "Billing" }]);
    fireEvent.change(screen.getByPlaceholderText("搜索应用名称、标识、域名或应用ID"), { target: { value: "bill" } });

    // The keyword is a server facet: the row set is whatever the backend
    // returned for it, never a local filter over the rows already on screen.
    await waitFor(() => expect(loaders.deploy).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ keyword: "bill", page: 1 }),
    ));
    expectText("Billing");
  });

  it("filters the bounded App Store group locally", async () => {
    const loaders = createLoaders();
    loaders["app-store"].mockResolvedValue([
      appStoreApplication,
      { ...appStoreApplication, id: "library-2", name: "billing-desktop" },
    ]);
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({ loaders, resolveContext, tenantId: "tenant-1" });

    await screen.findAllByText("Storefront");
    clickGroup("app-store");
    await screen.findAllByText("sdkwork-birdcoder");

    fireEvent.change(screen.getByPlaceholderText("搜索应用名称、标识、域名或应用ID"), { target: { value: "bill" } });

    await waitFor(() => expect(screen.queryAllByText("sdkwork-birdcoder").length).toBe(0));
    expectText("billing-desktop");
  });

  it("shows the tenant-wide store catalogue for organizations and explains the scope", async () => {
    const loaders = createLoaders();
    loaders["app-store"].mockResolvedValue([]);
    const resolveContext = vi.fn().mockResolvedValue({
      organizationId: "org-1",
      organizationName: "Platform",
      tenantId: "tenant-1",
    });
    renderPage({ loaders, organizationId: "org-1", resolveContext, tenantId: "tenant-1" });

    await screen.findAllByText("Storefront");
    clickGroup("app-store");

    // Listings belong to the tenant, so the group reads the tenant-wide catalogue
    // and tells the operator why the organization filter above does not apply.
    await screen.findByText(/上架项属于租户，不按组织拆分/);
    expectText("暂无应用");
  });

  it("renders the unavailable state with a retry action when a platform is not mounted", async () => {
    const loaders = createLoaders();
    loaders.deploy.mockRejectedValue(Object.assign(new Error("not found"), { status: 404 }));
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({ loaders, resolveContext, tenantId: "tenant-1" });

    clickGroup("deploy");

    await screen.findByText(/该应用体系在当前部署中未启用/);
    expect(screen.getByRole("button", { name: "重试" })).toBeTruthy();
  });

  it("explains why a deploy application without an IAM registration cannot issue a token", async () => {
    const loaders = createLoaders();
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    const issueToken = vi.fn().mockRejectedValue(Object.assign(new Error("tenant application was not found"), { status: 404 }));
    renderPage({ issueToken, loaders, resolveContext, tenantId: "tenant-1" });

    await screen.findAllByText("Storefront");
    clickGroup("deploy");
    await screen.findAllByText("Storefront");
    openAppConfigMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "访问令牌" }));

    await screen.findByText(/该应用未在 IAM 注册为已启用的租户应用/);
  });

  it("reports a missing access-credential permission instead of a generic failure", async () => {
    const loaders = createLoaders();
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    const issueToken = vi.fn().mockRejectedValue(Object.assign(new Error("forbidden"), { status: 403 }));
    renderPage({ issueToken, loaders, resolveContext, tenantId: "tenant-1" });

    await screen.findAllByText("Storefront");
    openAppConfigMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "访问令牌" }));

    await screen.findByText(/当前账号没有签发应用访问令牌的权限/);
  });

  it("keeps the history and configuration actions on one line", async () => {
    const loaders = createLoaders();
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({ loaders, resolveContext, tenantId: "tenant-1" });

    await screen.findAllByText("Storefront");
    const actions = document.querySelector("[data-application-row-actions]");
    expect(actions).not.toBeNull();
    // The deploy ledger and the update & distribution workbench are first-class
    // row commands next to the configuration trigger; all of them stay on one
    // line so the name column keeps its width.
    const buttons = within(actions as HTMLElement).getAllByRole("button");
    expect(buttons).toHaveLength(3);
    expect(buttons[0]?.textContent?.trim()).toBe("部署历史");
    expect(buttons[1]?.textContent?.trim()).toBe("更新");
    expect(buttons[2]?.textContent?.trim()).toBe("应用配置");
    expect((actions as HTMLElement).className).toContain("flex");
    expect((actions as HTMLElement).className).not.toContain("flex-wrap");
  });

  it("offers the detail page as a row command and navigates to it", async () => {
    const loaders = createLoaders();
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({ loaders, resolveContext, tenantId: "tenant-1" });

    await screen.findAllByText("Storefront");
    clickGroup("deploy");
    await screen.findAllByText("Storefront");
    openFirstAppConfigMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "详情" }));

    // The route is the deploy application's uuid, never the decimal id.
    await screen.findByText((_content, element) =>
      element?.textContent === `application-detail:/admin/applications/deploy/${deployApplication.id}`);
  });

  it("opens the runtime section from the application list configuration action", async () => {
    const loaders = createLoaders();
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({ loaders, resolveContext, tenantId: "tenant-1" });

    await screen.findAllByText("Storefront");
    clickGroup("deploy");
    await screen.findAllByText("Storefront");
    openFirstAppConfigMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "应用配置" }));

    await screen.findByText((_content, element) =>
      element?.textContent
        === `application-detail:/admin/applications/${deployApplication.deployApplicationId}/configuration/runtime?app=${deployApplication.id}`);
  });

  it("opens the login-verification section directly from the application list configuration action", async () => {
    const loaders = createLoaders();
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({ loaders, resolveContext, tenantId: "tenant-1" });

    await screen.findAllByText("Storefront");
    clickGroup("deploy");
    await screen.findAllByText("Storefront");
    openFirstAppConfigMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "登录验证配置" }));

    await screen.findByText((_content, element) =>
      element?.textContent
        === `application-detail:/admin/applications/${deployApplication.deployApplicationId}/configuration/login-verification?app=${deployApplication.id}`);
  });

  it("does not offer a deployment detail page on a non-deploy row", async () => {
    const loaders = createLoaders();
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({ loaders, resolveContext, tenantId: "tenant-1" });

    await screen.findAllByText("Storefront");
    clickGroup("app-store");
    await screen.findByText("sdkwork-birdcoder");
    openFirstAppConfigMenu();
    expect(screen.queryByRole("menuitem", { name: "详情" })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: "登录验证配置" })).toBeNull();
  });

  it("corrects a draft application's endpoint type from the row menu", async () => {
    const loaders = createLoaders();
    const draft: ApplicationRecord = {
      ...deployApplication,
      id: "deploy-draft-1",
      kind: "API_SERVICE",
      name: "Draft Flutter",
      status: "DRAFT",
    };
    loaders.deploy.mockResolvedValue([draft]);
    const correctKind = vi.fn().mockResolvedValue(undefined);
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({
      correctKind,
      loaders,
      permissionScope: ["deploy.apps.write"],
      resolveContext,
      tenantId: "tenant-1",
    });

    await screen.findAllByText("Draft Flutter");
    openAppConfigMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "修改应用类型" }));
    fireEvent.change(await screen.findByRole("combobox"), {
      target: { value: "FLUTTER_APP" },
    });
    fireEvent.click(screen.getByRole("button", { name: "保存修正" }));

    await waitFor(() => expect(correctKind).toHaveBeenCalledWith("deploy-draft-1", "FLUTTER_APP"));
    await screen.findByText(/应用类型已修正为 Flutter 应用/);
  });

  it("walks the App Store catalogue with the canonical footer instead of appending pages", async () => {
    const loaders = createLoaders();
    loaders["app-store"]
      .mockResolvedValueOnce({
        items: [appStoreApplication],
        pageInfo: { page: 1, pageSize: 20, hasMore: true, nextCursor: "cursor-page-2", totalItems: 41 },
      })
      .mockResolvedValueOnce({
        items: [{ ...appStoreApplication, id: "library-2", name: "billing-desktop" }],
        pageInfo: { page: 2, pageSize: 20, hasMore: false },
      });
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({
      activeView: "app-store",
      loaders,
      resolveContext,
      showViewNav: false,
      tenantId: "tenant-1",
    });

    await screen.findByText("sdkwork-birdcoder");
    // First page: the footer names the page and prints the server total.
    expect(screen.getByText("第 1 页")).toBeTruthy();
    expect(screen.getByText("共 41 个应用")).toBeTruthy();
    expect(loaders["app-store"]).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ pageSize: 20 }),
    );

    fireEvent.click(screen.getByRole("button", { name: "下一页" }));

    await screen.findByText("billing-desktop");
    // The next page is a server cursor move: the previous window is replaced,
    // never appended, and the cursor is the one the backend minted.
    expect(loaders["app-store"]).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ cursor: "cursor-page-2", pageSize: 20 }),
    );
    expect(screen.getByText("第 2 页")).toBeTruthy();
    expect(screen.queryByText("sdkwork-birdcoder")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "上一页" }));
    await screen.findByText("sdkwork-birdcoder");
    expect(screen.getByText("第 1 页")).toBeTruthy();
  });

  it("keeps the App Center header on one line without a back command and exposes listing CRUD", async () => {
    const loaders = createLoaders();
    const listingService = createListingService();
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({
      activeView: "app-store",
      listingService,
      loaders,
      permissionScope: ["cloudrouter.admin.access"],
      resolveContext,
      showViewNav: false,
      tenantId: "tenant-1",
    });

    await screen.findByText("sdkwork-birdcoder");
    // The App Center view is a shell-sidebar route, so the page header carries
    // no back command, no repeated title or subtitle, and sits on one row with
    // the query controls and the actions.
    expect(screen.queryByRole("button", { name: "返回" })).toBeNull();
    expect(screen.queryByRole("heading")).toBeNull();
    expect(document.querySelector("[data-application-center-list-header]")).not.toBeNull();
    expect(document.querySelector("[data-application-center-header-actions]")).not.toBeNull();

    const details = screen.getByRole("button", { name: "详情" });
    const visibility = screen.getByRole("button", { name: "调整可见性" });
    const delist = screen.getByRole("button", { name: "下架" });
    // The commands target one selected row, so they stay disabled until the
    // row checkbox is checked.
    expect((details as HTMLButtonElement).disabled).toBe(true);
    expect((visibility as HTMLButtonElement).disabled).toBe(true);
    expect((delist as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole("checkbox", { name: /Select row sdkwork-birdcoder/ }));
    await waitFor(() => expect((details as HTMLButtonElement).disabled).toBe(false));
    expect((visibility as HTMLButtonElement).disabled).toBe(false);
    expect((delist as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(delist);
    await screen.findByText("下架应用");
    fireEvent.change(screen.getByLabelText("操作原因"), { target: { value: "重复上架" } });
    fireEvent.click(screen.getByRole("button", { name: "确认下架" }));

    await waitFor(() => expect(listingService.updateStatus).toHaveBeenCalledWith("library-1", {
      listingStatus: "DELISTED",
      reason: "重复上架",
    }));
    await screen.findByText("应用已下架。");
  });

  it("delists a multi-row selection with one shared reason", async () => {
    const loaders = createLoaders();
    const listingService = createListingService();
    loaders["app-store"].mockResolvedValue([
      appStoreApplication,
      { ...appStoreApplication, id: "library-2", name: "billing-desktop" },
      { ...appStoreApplication, id: "library-3", name: "orders-desktop", status: "delisted" },
    ]);
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({
      activeView: "app-store",
      listingService,
      loaders,
      permissionScope: ["cloudrouter.admin.access"],
      resolveContext,
      showViewNav: false,
      tenantId: "tenant-1",
    });

    await screen.findByText("sdkwork-birdcoder");
    const batchDelist = screen.getByRole("button", { name: "批量下架" }) as HTMLButtonElement;
    // Nothing is checked yet, so the batch command is inert.
    expect(batchDelist.disabled).toBe(true);

    fireEvent.click(screen.getByRole("checkbox", { name: /Select row sdkwork-birdcoder/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Select row billing-desktop/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Select row orders-desktop/ }));

    // The readout prints the whole checked count, and the per-listing commands
    // stay inert because they act on exactly one row.
    expect(screen.getByText("已选 3 项")).toBeTruthy();
    expect((screen.getByRole("button", { name: "详情" }) as HTMLButtonElement).disabled).toBe(true);
    await waitFor(() => expect(batchDelist.disabled).toBe(false));

    fireEvent.click(batchDelist);
    await screen.findByText("批量下架应用");
    // The already delisted row is skipped rather than sent again.
    expect(screen.getByText(/sdkwork-birdcoder, billing-desktop/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("操作原因"), { target: { value: "批量清理" } });
    fireEvent.click(screen.getByRole("button", { name: "确认下架 2 个应用" }));

    await waitFor(() => expect(listingService.updateStatus).toHaveBeenCalledTimes(2));
    expect(listingService.updateStatus).toHaveBeenCalledWith("library-1", {
      listingStatus: "DELISTED",
      reason: "批量清理",
    });
    expect(listingService.updateStatus).toHaveBeenCalledWith("library-2", {
      listingStatus: "DELISTED",
      reason: "批量清理",
    });
    await screen.findByText(/已下架 2 个应用。/);
    // The run clears the selection so a retry cannot inherit stale rows.
    expect(screen.queryByText("已选 3 项")).toBeNull();
  });

  it("reads a listing from the header detail command", async () => {
    const loaders = createLoaders();
    const listingService = createListingService();
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({
      activeView: "app-store",
      listingService,
      loaders,
      permissionScope: ["cloudrouter.admin.access"],
      resolveContext,
      showViewNav: false,
      tenantId: "tenant-1",
    });

    await screen.findByText("sdkwork-birdcoder");
    fireEvent.click(screen.getByRole("checkbox", { name: /Select row sdkwork-birdcoder/ }));
    fireEvent.click(screen.getByRole("button", { name: "详情" }));

    await screen.findByText("应用详情");
    expect(listingService.getListing).toHaveBeenCalledWith("library-1");
  });

  it("shows the App Store listing name, icon tile and category list", async () => {
    const loaders = createLoaders();
    loaders["app-store"].mockResolvedValue([
      {
        ...appStoreApplication,
        categories: [
          { categoryId: "cat-1", categoryCode: "productivity", displayName: "效率", isPrimary: true },
          { categoryId: "cat-2", displayName: "工具" },
        ],
        name: "Acme Notes",
      },
    ]);
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({
      activeView: "app-store",
      loaders,
      resolveContext,
      showViewNav: false,
      tenantId: "tenant-1",
    });

    await screen.findByText("Acme Notes");
    // The row keeps a visual identity even before a store icon is uploaded:
    // the fallback tile prints the application's initial.
    expect(document.querySelector('[data-listing-icon="fallback"]')?.textContent).toBe("A");
    expect(screen.getByRole("columnheader", { name: "所在分类" })).toBeTruthy();
    expect(screen.getByText("效率")).toBeTruthy();
    expect(screen.getByText("工具")).toBeTruthy();
  });

  it("opens download settings only on an App Store row with an application id", async () => {
    const loaders = createLoaders();
    loaders["app-store"].mockResolvedValue([
      { ...appStoreApplication, appId: "acme-notes", name: "Acme Notes" },
      { ...appStoreApplication, id: "library-9", name: "No App Id" },
    ]);
    const downloadProfileService: AppDownloadProfileService = {
      retrieve: vi.fn().mockResolvedValue({ appId: "acme-notes", version: 0 }),
      save: vi.fn(),
    };
    const resolveContext = vi.fn().mockResolvedValue({ tenantId: "tenant-1", tenantName: "Acme" });
    renderPage({
      activeView: "app-store",
      downloadProfileService,
      loaders,
      resolveContext,
      showViewNav: false,
      tenantId: "tenant-1",
    });

    await screen.findByText("Acme Notes");
    const rowActionGroups = document.querySelectorAll("[data-application-row-actions]");
    const triggers = within(rowActionGroups[0] as HTMLElement).getAllByRole("button", {
      name: "应用配置",
    });
    // Row 1 carries an application id and offers the command; row 2 does not.
    fireEvent.pointerDown(triggers[0]!, { button: 0, ctrlKey: false, pointerType: "mouse" });
    expect(await screen.findByRole("menuitem", { name: "下载设置" })).toBeTruthy();
    fireEvent.click(screen.getByRole("menuitem", { name: "下载设置" }));

    expect(await screen.findByText("/app/acme-notes")).toBeTruthy();
    expect(downloadProfileService.retrieve).toHaveBeenCalledWith("acme-notes");

    cleanup();
    renderPage({
      activeView: "app-store",
      downloadProfileService,
      loaders: {
        ...loaders,
        "app-store": vi.fn().mockResolvedValue([
          { ...appStoreApplication, id: "library-9", name: "No App Id" },
        ]),
      },
      resolveContext,
      showViewNav: false,
      tenantId: "tenant-1",
    });
    await screen.findByText("No App Id");
    fireEvent.pointerDown(
      within(document.querySelector("[data-application-row-actions]") as HTMLElement).getByRole(
        "button",
        { name: "应用配置" },
      ),
      { button: 0, ctrlKey: false, pointerType: "mouse" },
    );
    // The menu itself is open (the access-token command is always offered), but
    // a row without a catalog application id has no download detail page.
    await screen.findByRole("menuitem", { name: "访问令牌" });
    expect(screen.queryByRole("menuitem", { name: "下载设置" })).toBeNull();
  });
});
