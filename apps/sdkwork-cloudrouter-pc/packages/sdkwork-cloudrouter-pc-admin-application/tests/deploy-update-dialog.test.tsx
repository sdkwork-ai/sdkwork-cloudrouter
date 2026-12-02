/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { SdkworkI18nProvider } from "@sdkwork/i18n-pc-react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApplicationManagementPage, createAppUpdateService } from "../src";
import type {
  ApplicationCatalogContext,
  ApplicationGroupId,
  ApplicationRecord,
  AppUpdateTransport,
} from "../src";

/**
 * Update & distribution is a per-application command, not a page-level view.
 *
 * The deploy route keeps one application list; the row's update command opens
 * that application's own update dialog, its release ledger is a drawer, and the
 * URL never changes.
 */

const copy = {
  updates: "更新与分发",
  releases: "发布记录",
  releaseDescription: "每个版本一条只追加记录；回滚只针对已被替代的版本。",
};

const deployApplication: ApplicationRecord = {
  environment: "production",
  groupId: "deploy",
  id: "deploy-1",
  kind: "DESKTOP_APP",
  name: "BirdCoder Desktop",
  reference: "birdcoder",
  status: "ACTIVE",
};

const secondApplication: ApplicationRecord = {
  environment: "production",
  groupId: "deploy",
  id: "deploy-2",
  kind: "WECHAT_MINIPROGRAM",
  name: "WeChat Storefront",
  reference: "wechat-storefront",
  status: "ACTIVE",
};

function createLoaders() {
  return {
    "app-store": vi.fn().mockResolvedValue([]),
    deploy: vi.fn().mockResolvedValue([deployApplication, secondApplication]),
    iam: vi.fn().mockResolvedValue([]),
  } satisfies Partial<Record<ApplicationGroupId, () => Promise<readonly ApplicationRecord[]>>>;
}

const resolveContext = vi.fn().mockResolvedValue({
  tenantId: "tenant-1",
  tenantName: "Acme",
} satisfies ApplicationCatalogContext);

function updateTransport(): AppUpdateTransport {
  return {
    rollout: { publish: vi.fn(async () => ({})) },
    summary: {
      retrieve: vi.fn(async (appId) => ({
        appId,
        missingPlatforms: ["android"],
        platforms: [],
        publishedCount: 0,
        targetCount: 0,
      })),
    },
    targets: {
      delete: vi.fn(async () => undefined),
      list: vi.fn(async () => ({ items: [], pageInfo: { page: 1, pageSize: 100 } })),
      releases: {
        list: vi.fn(async () => ({ items: [], pageInfo: { page: 1, pageSize: 20 } })),
        publish: vi.fn(async () => ({})),
        rollback: vi.fn(async () => ({})),
      },
      retrieve: vi.fn(async () => ({})),
      update: vi.fn(async () => ({})),
    },
  };
}

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="location-search">{location.search}</span>;
}

function renderPage(fake = updateTransport()) {
  render(
    <SdkworkI18nProvider locale="zh-CN">
      <MemoryRouter initialEntries={["/admin/applications/deploy"]}>
        <ApplicationManagementPage
          activeView="deploy"
          appUpdateService={createAppUpdateService(fake)}
          backTo="/admin"
          loaders={createLoaders()}
          loadOrganizations={() => Promise.resolve([])}
          resolveContext={resolveContext}
          showViewNav={false}
          tenantId="tenant-1"
        />
        <LocationProbe />
      </MemoryRouter>
    </SdkworkI18nProvider>,
  );
  return fake;
}

function locationSearch(): string {
  return screen.getByTestId("location-search").textContent ?? "";
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("deploy route: per-application update surfaces", () => {
  it("keeps the page as a single application list with no view tabs", async () => {
    renderPage();

    await screen.findByText("BirdCoder Desktop");
    expect(screen.queryByRole("tab", { name: copy.updates })).toBeNull();
    expect(document.querySelector("[data-application-updates-view]")).toBeNull();
    expect(document.querySelector("[data-application-update-workspace]")).toBeNull();
    // The left rail is the category switch; it is the only tab list on the page.
    expect(screen.getAllByRole("tab", { name: /应用|全部/ }).length).toBeGreaterThan(0);
    expect(locationSearch()).toBe("");
  });

  it("opens one application's update dialog from its row command", async () => {
    const fake = renderPage();

    await screen.findByText("BirdCoder Desktop");
    const entry = document.querySelector('[data-application-updates-action="open"]');
    expect(entry).not.toBeNull();
    fireEvent.click(entry as HTMLElement);

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("BirdCoder Desktop")).toBeTruthy();
    // No dialog tabs: the platform matrix is the content, and the release
    // ledger opens as a drawer.
    expect(within(dialog).queryAllByRole("tab")).toHaveLength(0);
    expect(within(dialog).getByRole("button", { name: copy.releases })).toBeTruthy();

    await waitFor(() => expect(fake.targets.list).toHaveBeenCalledWith("deploy-1", expect.anything()));
    expect(locationSearch()).toBe("");
  });

  it("opens the release ledger drawer from the row's configuration menu", async () => {
    const fake = renderPage();

    await screen.findByText("BirdCoder Desktop");
    const configButton = screen.getAllByRole("button", { name: "应用配置" })[0]!;
    fireEvent.pointerDown(configButton, { button: 0, ctrlKey: false, pointerType: "mouse" });
    fireEvent.click(configButton);
    fireEvent.click(await screen.findByRole("menuitem", { name: copy.releases }));

    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getByText(new RegExp(`${deployApplication.name}`))).toBeTruthy();
    expect(within(drawer).getByText(new RegExp(copy.releaseDescription))).toBeTruthy();
    await waitFor(() => expect(fake.targets.list).toHaveBeenCalledWith("deploy-1", expect.anything()));
    // An empty ledger says so instead of rendering a blank table.
    expect(within(drawer).getByText(/该目标还没有发布记录/)).toBeTruthy();
  });

  it("closes the dialog back to the same list", async () => {
    renderPage();

    await screen.findByText("BirdCoder Desktop");
    fireEvent.click(document.querySelector('[data-application-updates-action="open"]') as HTMLElement);
    await screen.findByRole("dialog");

    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.getByText("BirdCoder Desktop")).toBeTruthy();
  });
});
