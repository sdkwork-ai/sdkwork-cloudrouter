import { describe, expect, it, vi } from "vitest";

import {
  buildCatalogBody,
  buildDownloadSource,
  buildItemBody,
  buildUpdateBody,
  classifyDownloadCatalogError,
  createDownloadCatalogAdminService,
  emptyCardDraft,
  emptyCatalogDraft,
  emptyItemDraft,
  emptyUpdateDraft,
  isSafeDownloadHref,
  mapDownloadCatalog,
  mapDownloadCatalogSummary,
  normalizeDownloadHref,
  validateCardDraft,
  validateCatalogDraft,
  validateItemDraft,
  validateUpdateDraft,
  type DownloadCatalogTransport,
} from "../src";

/**
 * Download catalog admin service: the generated Deploy wire shape in, typed
 * records out; drafts in, request bodies out; invalid forms refused before the
 * network. The version history page depends on `release.list` mapping as well.
 */

const catalogPayload = {
  appId: "app-uuid-1",
  cards: [
    {
      cardKey: "desktop",
      description: "Windows and macOS installers",
      hidden: false,
      id: "card-1",
      items: [
        {
          architecture: "x64",
          disabled: false,
          downloadSource: { href: "https://downloads.example.com/app.msi" },
          id: "item-1",
          itemKey: "windows-x64",
          label: "Windows 10/11",
          platform: "windows",
          primaryAction: true,
          sizeBytes: "104857600",
          sortOrder: 0,
          update: {
            allowDowngrade: false,
            allowedChannels: ["stable"],
            allowPrerelease: false,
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

function transport(overrides: Partial<DownloadCatalogTransport> = {}): DownloadCatalogTransport {
  return {
    app: { list: vi.fn(async () => ({ items: [], pageInfo: {} })) },
    channels: { list: vi.fn(async () => ({ items: [], pageInfo: {} })) },
    downloads: {
      downloadCard: {
        delete: vi.fn(async () => undefined),
        update: vi.fn(async () => ({})),
      },
      downloadCatalog: {
        list: vi.fn(async () => ({ items: [] })),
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
      list: vi.fn(async () => ({ items: [], pageInfo: {} })),
    },
    ...overrides,
  };
}

describe("download catalog mapping", () => {
  it("maps the nested catalog, card, installer and update policy", () => {
    const catalog = mapDownloadCatalog(catalogPayload);

    expect(catalog).toBeTruthy();
    expect(catalog?.catalogKey).toBe("birdcoder-desktop");
    expect(catalog?.status).toBe("PUBLISHED");
    expect(catalog?.appId).toBe("app-uuid-1");
    expect(catalog?.cards[0]?.items[0]).toMatchObject({
      architecture: "x64",
      disabled: false,
      itemKey: "windows-x64",
      platform: "windows",
      sizeBytes: "104857600",
      version: "1.4.0",
    });
    expect(catalog?.cards[0]?.items[0]?.update).toMatchObject({
      allowedChannels: ["stable"],
      channelKey: "stable",
      checkIntervalMinutes: 15,
      enabled: true,
      provider: "deployments",
      rolloutPercentage: 25,
    });
  });

  it("carries the linked app id on catalog list summaries", async () => {
    // The per-application configuration page finds its catalog by matching
    // `appId` on the list summary, so the summary mapping must not drop it.
    const summary = mapDownloadCatalogSummary({
      appId: "app-uuid-1",
      catalogKey: "birdcoder-desktop",
      id: "catalog-1",
      productKey: "birdcoder",
      productName: "BirdCoder",
      productVersion: "1.4.0",
      revision: "7",
      status: "PUBLISHED",
      updatedAt: "2026-01-02T00:00:00Z",
      version: "9",
    });
    expect(summary?.appId).toBe("app-uuid-1");

    const service = createDownloadCatalogAdminService(transport({
      downloads: {
        ...transport().downloads,
        downloadCatalog: {
          list: vi.fn(async () => ({
            items: [{
              appId: "app-uuid-1",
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
      },
    }));
    const rows = await service.listCatalogs();
    expect(rows).toHaveLength(1);
    expect(rows[0]?.appId).toBe("app-uuid-1");
  });

  it("maps release pages without losing the has-more signal", async () => {
    const fake = transport({
      release: {
        list: vi.fn(async () => ({
          items: [
            {
              buildNumber: "42",
              createdAt: "2026-01-01T00:00:00Z",
              id: "release-1",
              releaseStatus: "ACTIVE",
              semanticVersion: "1.4.0",
            },
          ],
          pageInfo: { hasMore: true, page: 1, pageSize: 20, totalItems: "41" },
        })),
      },
    });
    const service = createDownloadCatalogAdminService(fake);

    const page = await service.listReleases("app-uuid-1");

    expect(page.items[0]).toMatchObject({ semanticVersion: "1.4.0", buildNumber: "42" });
    expect(page.pageInfo).toMatchObject({ hasMore: true, totalItems: 41 });
  });
});

describe("download catalog bodies", () => {
  it("builds a URL source and a Drive source", () => {
    const urlDraft = emptyItemDraft("desktop");
    urlDraft.href = "downloads.example.com/app.msi";
    expect(buildDownloadSource(urlDraft)).toEqual({ href: "https://downloads.example.com/app.msi" });

    const driveDraft = emptyItemDraft("desktop");
    driveDraft.sourceKind = "drive";
    driveDraft.driveNodeId = "node-1";
    driveDraft.driveShareToken = "share-1";
    expect(buildDownloadSource(driveDraft)).toEqual({
      drive: { nodeId: "node-1", shareToken: "share-1" },
    });
  });

  it("sends the editable fields, including cleared text values", () => {
    const draft = emptyItemDraft("desktop");
    draft.itemKey = "windows-x64";
    draft.label = "Windows 10/11";
    draft.version = "1.4.0";
    draft.href = "https://downloads.example.com/app.msi";
    draft.sizeBytes = "104857600";

    expect(buildItemBody(draft)).toMatchObject({
      architecture: "x64",
      disabled: false,
      label: "Windows 10/11",
      platform: "windows",
      sizeBytes: "104857600",
      version: "1.4.0",
    });
  });

  it("sends update channel and rollout fields", () => {
    const draft = emptyUpdateDraft("stable");
    draft.channelId = "channel-1";
    draft.rolloutPercentage = "25";
    draft.allowedChannels = ["stable"];

    expect(buildUpdateBody(draft)).toMatchObject({
      allowedChannels: ["stable"],
      channelId: "channel-1",
      channelKey: "stable",
      provider: "deployments",
      rolloutPercentage: 25,
    });
  });

  it("keeps the catalog key out of the body because the path owns it", () => {
    const draft = emptyCatalogDraft();
    draft.catalogKey = "birdcoder-desktop";
    draft.productKey = "birdcoder";
    draft.productName = "BirdCoder";
    draft.productVersion = "1.4.0";

    expect(buildCatalogBody(draft)).toEqual({
      defaultChannelKey: "stable",
      productKey: "birdcoder",
      productName: "BirdCoder",
      productVersion: "1.4.0",
    });
  });
});

describe("download catalog validation", () => {
  it("requires product identity and a valid catalog key", () => {
    const draft = emptyCatalogDraft();
    const codes = validateCatalogDraft(draft).map((issue) => issue.code);
    expect(codes).toContain("catalog-key-required");
    expect(codes).toContain("product-key-required");
    expect(codes).toContain("product-name-required");
    expect(codes).toContain("product-version-required");
  });

  it("rejects an unsafe download URL and accepts a bare host", () => {
    expect(isSafeDownloadHref("javascript:alert(1)")).toBe(false);
    expect(isSafeDownloadHref("/downloads/app.msi")).toBe(true);
    expect(normalizeDownloadHref("downloads.example.com/app.msi"))
      .toBe("https://downloads.example.com/app.msi");
  });

  it("requires a disabled installer to keep no source", () => {
    const draft = emptyItemDraft("desktop");
    draft.itemKey = "windows-x64";
    draft.label = "Windows";
    draft.version = "1.4.0";
    draft.disabled = true;
    draft.href = "";
    const codes = validateItemDraft(draft, {
      existingItems: [],
      surface: "desktop",
    }).map((issue) => issue.code);
    expect(codes).not.toContain("item-source-required");
  });

  it("refuses a duplicate platform/architecture target in the same card", () => {
    const draft = emptyItemDraft("desktop");
    draft.itemKey = "windows-x64-2";
    draft.label = "Windows";
    draft.version = "1.4.0";
    draft.href = "https://downloads.example.com/app.msi";
    const codes = validateItemDraft(draft, {
      existingItems: [{
        architecture: "x64",
        disabled: false,
        downloadSource: {},
        id: "item-1",
        itemKey: "windows-x64",
        label: "Windows",
        platform: "windows",
        primaryAction: false,
        sortOrder: 0,
      }],
      surface: "desktop",
    }).map((issue) => issue.code);
    expect(codes).toContain("item-target-duplicate");
  });

  it("validates update provider-specific requirements", () => {
    const draft = emptyUpdateDraft("stable");
    draft.provider = "generic";
    expect(validateUpdateDraft(draft).map((issue) => issue.code))
      .toContain("update-feed-required");
    draft.provider = "deployments";
    expect(validateUpdateDraft(draft).map((issue) => issue.code))
      .toContain("update-channel-required");
  });

  it("validates card identity and sort order", () => {
    const draft = emptyCardDraft("desktop");
    draft.cardKey = "desktop";
    draft.title = "Desktop";
    draft.sortOrder = "100001";
    expect(validateCardDraft(draft).map((issue) => issue.code))
      .toContain("card-sort-invalid");
  });
});

describe("download catalog failures", () => {
  it("normalizes transport statuses", async () => {
    const fake = transport();
    (fake.downloads.downloadCatalog.list as ReturnType<typeof vi.fn>).mockRejectedValue(
      Object.assign(new Error("forbidden"), { status: 403 }),
    );
    const service = createDownloadCatalogAdminService(fake);

    await expect(service.listCatalogs()).rejects.toMatchObject({ kind: "forbidden" });
    expect(classifyDownloadCatalogError({ status: 409 })).toBe("conflict");
    expect(classifyDownloadCatalogError({ status: 422 })).toBe("validation");
  });
});
