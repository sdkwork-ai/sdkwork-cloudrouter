/* @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SdkworkI18nProvider } from "@sdkwork/i18n-pc-react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DownloadManagementPage, createDownloadCatalogAdminService } from "../src";
import { zh } from "../src/i18n/zh-CN/iam/application/catalog";
import type { DownloadCatalogTransport } from "../src";

/**
 * Update & download management: the catalog list, the surface/installer matrix,
 * the per-installer update policy tab, and the linked application's release
 * history all render from the generated Deploy clients behind the service seam.
 */

const copy = zh.downloadCatalog;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const catalogPayload = {
  appId: "app-uuid-1",
  cards: [
    {
      cardKey: "desktop",
      description: "Windows installers",
      hidden: false,
      id: "card-1",
      items: [
        {
          architecture: "x64",
          disabled: false,
          downloadSource: { href: "https://downloads.example.com/birdcoder.msi" },
          id: "item-1",
          itemKey: "windows-x64",
          label: "Windows 10/11",
          platform: "windows",
          primaryAction: true,
          sizeBytes: "104857600",
          sortOrder: 0,
          update: {
            allowedChannels: ["stable"],
            channelKey: "stable",
            checkIntervalMinutes: 15,
            enabled: true,
            provider: "deployments",
            rolloutPercentage: 25,
          },
          version: "1.4.0",
        },
      ],
      kind: "desktop",
      primaryStrategy: "detected-platform",
      sortOrder: 0,
      title: "Desktop",
    },
  ],
  catalogKey: "birdcoder-desktop",
  createdAt: "2026-01-01T00:00:00Z",
  defaultChannelKey: "stable",
  id: "catalog-1",
  productKey: "birdcoder",
  productName: "BirdCoder",
  productVersion: "1.4.0",
  revision: "7",
  status: "PUBLISHED",
  updatedAt: "2026-01-02T00:00:00Z",
  version: "9",
};

function fakeTransport(overrides: Partial<DownloadCatalogTransport> = {}): DownloadCatalogTransport {
  return {
    app: {
      list: vi.fn(async () => ({
        items: [{ appKind: "PC_WEB", id: "app-uuid-1", name: "BirdCoder Desktop", slug: "birdcoder" }],
        pageInfo: {},
      })),
    },
    channels: {
      list: vi.fn(async () => ({
        items: [{ channelKey: "stable", currentReleaseVersion: "1.4.0", id: "channel-1" }],
        pageInfo: {},
      })),
    },
    downloads: {
      downloadCard: {
        delete: vi.fn(async () => undefined),
        update: vi.fn(async () => ({})),
      },
      downloadCatalog: {
        list: vi.fn(async () => ({
          items: [{
            catalogKey: "birdcoder-desktop",
            id: "catalog-1",
            productKey: "birdcoder",
            productName: "BirdCoder",
            productVersion: "1.4.0",
            revision: "7",
            status: "PUBLISHED",
            updatedAt: "2026-01-02T00:00:00Z",
            version: "9",
          }],
        })),
        publish: vi.fn(async () => catalogPayload),
        retrieve: vi.fn(async () => catalogPayload),
        update: vi.fn(async () => catalogPayload),
      },
      downloadItem: {
        delete: vi.fn(async () => undefined),
        update: vi.fn(async () => ({})),
      },
      downloadUpdate: {
        update: vi.fn(async () => ({})),
      },
    },
    release: {
      list: vi.fn(async () => ({
        items: [{
          buildNumber: "42",
          createdAt: "2026-01-01T00:00:00Z",
          id: "release-1",
          releaseStatus: "ACTIVE",
          semanticVersion: "1.4.0",
        }],
        pageInfo: { hasMore: false, page: 1, pageSize: 20, totalItems: "1" },
      })),
    },
    ...overrides,
  };
}

function renderPage(
  transport: DownloadCatalogTransport = fakeTransport(),
  options: { initialAppId?: string } = {},
) {
  return render(
    <SdkworkI18nProvider locale="zh-CN">
      <DownloadManagementPage
        initialAppId={options.initialAppId}
        initialCatalogKey="birdcoder-desktop"
        service={createDownloadCatalogAdminService(transport)}
      />
    </SdkworkI18nProvider>,
  );
}

describe("update & download management page", () => {
  it("renders the catalog list and the product overview", async () => {
    renderPage();

    await screen.findAllByText("BirdCoder");
    expect(document.querySelector('[data-download-catalog-item="birdcoder-desktop"]')).not.toBeNull();
    expect(screen.getByLabelText(copy.overview.summaryTitle)).toBeTruthy();
    expect(screen.getAllByText("1.4.0").length).toBeGreaterThan(0);
    expect(screen.getAllByText("已发布").length).toBeGreaterThan(0);
  });

  it("shows the surface matrix with platform and CPU architecture", async () => {
    renderPage();

    await screen.findAllByText("BirdCoder");
    fireEvent.mouseDown(screen.getByRole("tab", { name: "下载渠道" }));

    await screen.findByText("Desktop");
    expect(screen.getByText("Windows · x64")).toBeTruthy();
    expect(screen.getByText("Windows 10/11")).toBeTruthy();
    expect(screen.getByRole("link", { name: /downloads\.example\.com\/birdcoder\.msi/ })).toBeTruthy();
  });

  it("lists every installer and its update policy in the updates tab", async () => {
    renderPage();

    await screen.findAllByText("BirdCoder");
    fireEvent.mouseDown(screen.getByRole("tab", { name: "更新策略" }));

    await screen.findByText("已启用 1 / 1 个安装包");
    expect(screen.getByText("Deploy 内置")).toBeTruthy();
    expect(screen.getByText("25%")).toBeTruthy();
    expect(screen.getByRole("button", { name: "更新配置" })).toBeTruthy();
  });

  it("shows the linked application's immutable release history", async () => {
    renderPage();

    await screen.findAllByText("BirdCoder");
    fireEvent.mouseDown(screen.getByRole("tab", { name: "版本历史" }));

    await screen.findByText("生效中");
    expect(screen.getByText("发布版本历史")).toBeTruthy();
    expect(screen.getByText("42")).toBeTruthy();
  });

  it("opens the installer editor with the current record", async () => {
    renderPage();

    await screen.findAllByText("BirdCoder");
    fireEvent.mouseDown(screen.getByRole("tab", { name: "下载渠道" }));
    await screen.findByText("Desktop");
    fireEvent.click(screen.getByRole("button", { name: "编辑 windows-x64" }));

    await screen.findByText("编辑安装包");
    expect(screen.getByDisplayValue("Windows 10/11")).toBeTruthy();
    expect(screen.getByDisplayValue("1.4.0")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Drive 资源" }));
    expect(screen.getByRole("button", { name: "上传安装包" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "取消" }));
    await waitFor(() => expect(screen.queryByText("编辑安装包")).toBeNull());
  });

  it("preselects the embedded application when creating a catalog", async () => {
    renderPage(fakeTransport(), { initialAppId: "app-uuid-1" });

    await screen.findAllByText("BirdCoder");
    fireEvent.click(screen.getAllByRole("button", { name: copy.actions.createCatalog })[0]);

    await screen.findAllByText(copy.dialogs.createCatalog);
    const linkedSelect = [...document.querySelectorAll("select")].find((select) =>
      [...select.options].some((option) => option.value === "app-uuid-1"));
    expect(linkedSelect).toBeTruthy();
    expect((linkedSelect as HTMLSelectElement).value).toBe("app-uuid-1");
  });

  it("explains a forbidden catalog directory instead of rendering an empty list", async () => {
    const transport = fakeTransport();
    (transport.downloads.downloadCatalog.list as ReturnType<typeof vi.fn>).mockRejectedValue(
      Object.assign(new Error("forbidden"), { status: 403 }),
    );
    renderPage(transport);

    await screen.findAllByText(copy.loadErrorForbidden);
    expect(screen.queryByText(copy.emptyTitle)).toBeNull();
  });
});
