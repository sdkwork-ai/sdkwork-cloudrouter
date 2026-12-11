import {
  getSdkworkDeploymentsAppSdkClient,
  getSdkworkDeploymentsBackendSdkClient,
} from "@sdkwork/cloudroutes-pc-commons/runtime";

import type {
  DownloadAppOption,
  DownloadArchitecture,
  DownloadCardDraft,
  DownloadCardRecord,
  DownloadCatalogDraft,
  DownloadCatalogIssue,
  DownloadCatalogIssueCode,
  DownloadCatalogRecord,
  DownloadCatalogStatus,
  DownloadCatalogSummaryRecord,
  DownloadChannelKey,
  DownloadChannelOption,
  DownloadItemDraft,
  DownloadItemRecord,
  DownloadPlatform,
  DownloadPrimaryStrategy,
  DownloadReleasePage,
  DownloadReleaseRecord,
  DownloadSourceKind,
  DownloadSurfaceKind,
  DownloadUpdateConfig,
  DownloadUpdateDraft,
  DownloadUpdateProvider,
} from "../types/download-catalog";
import {
  DOWNLOAD_ARCHITECTURES,
  DOWNLOAD_CHANNELS,
  DOWNLOAD_PLATFORMS,
  DOWNLOAD_SURFACE_PRESETS,
  DOWNLOAD_UPDATE_PROVIDERS,
  downloadSurfaceSupportsPlatform,
  resolveDownloadSurface,
} from "../types/download-catalog";

/**
 * Update & download management read/write service.
 *
 * The Deploy backend owns the catalog (`downloads.downloadCatalog|downloadCard|
 * downloadItem|downloadUpdate`). This module is the only place in the App
 * Center that knows that: it maps the wire shape into the console's typed
 * records, turns drafts into request bodies, normalizes failures, and keeps the
 * editor's validation rules pure so a dialog and a test agree.
 *
 * Version history is the immutable release ledger of the deploy application the
 * catalog links to (`release.list`). The download catalog itself has no
 * historical revision endpoint, so the UI presents the current catalog revision
 * plus the linked application's release history rather than inventing a
 * tenant-local history that no other operator could see.
 */

const PAGE_SIZE = 200;
const RELEASE_PAGE_SIZE = 20;
const CATALOG_KEY_PATTERN = /^[a-z0-9][a-z0-9._-]{1,63}$/u;
const VERSION_PATTERN = /^[0-9]+(?:\.[0-9]+){0,3}(?:[-+][0-9A-Za-z.-]+)?$/u;

/** A normalized, typed failure the page can explain. */
export type DownloadCatalogErrorKind =
  | "unauthorized"
  | "forbidden"
  | "not-found"
  | "conflict"
  | "validation"
  | "unavailable"
  | "unknown";

export class DownloadCatalogAdminError extends Error {
  readonly kind: DownloadCatalogErrorKind;
  readonly status?: number;

  constructor(kind: DownloadCatalogErrorKind, message: string, status?: number) {
    super(message);
    this.name = "DownloadCatalogAdminError";
    this.kind = kind;
    if (status !== undefined) {
      this.status = status;
    }
  }
}

/** Transport seam; production passes the generated Deploy clients. */
export interface DownloadCatalogTransport {
  downloads: {
    downloadCatalog: {
      list(): Promise<unknown>;
      retrieve(catalogKey: string): Promise<unknown>;
      update(
        catalogKey: string,
        body: object,
        params: { idempotencyKey: string },
      ): Promise<unknown>;
      publish(catalogKey: string): Promise<unknown>;
    };
    downloadCard: {
      update(
        catalogKey: string,
        cardKey: string,
        body: object,
        params: { idempotencyKey: string },
      ): Promise<unknown>;
      delete(catalogKey: string, cardKey: string): Promise<void>;
    };
    downloadItem: {
      update(
        catalogKey: string,
        cardKey: string,
        itemKey: string,
        body: object,
        params: { idempotencyKey: string },
      ): Promise<unknown>;
      delete(catalogKey: string, cardKey: string, itemKey: string): Promise<void>;
    };
    downloadUpdate: {
      update(
        catalogKey: string,
        cardKey: string,
        itemKey: string,
        body: object,
        params: { idempotencyKey: string },
      ): Promise<unknown>;
    };
  };
  app?: {
    list(params?: { page?: number; pageSize?: number }): Promise<unknown>;
  };
  release?: {
    list(appId: string, params?: { page?: number; pageSize?: number }): Promise<unknown>;
  };
  channels?: {
    list(appId: string): Promise<unknown>;
  };
}

/** All operations the management page renders. */
export interface DownloadCatalogAdminService {
  listCatalogs(): Promise<DownloadCatalogSummaryRecord[]>;
  retrieveCatalog(catalogKey: string): Promise<DownloadCatalogRecord>;
  saveCatalog(catalogKey: string, draft: DownloadCatalogDraft): Promise<DownloadCatalogRecord>;
  publishCatalog(catalogKey: string): Promise<DownloadCatalogRecord>;
  saveCard(
    catalogKey: string,
    cardKey: string,
    draft: DownloadCardDraft,
  ): Promise<DownloadCardRecord>;
  deleteCard(catalogKey: string, cardKey: string): Promise<void>;
  saveItem(
    catalogKey: string,
    cardKey: string,
    itemKey: string,
    draft: DownloadItemDraft,
  ): Promise<DownloadItemRecord>;
  deleteItem(catalogKey: string, cardKey: string, itemKey: string): Promise<void>;
  saveUpdate(
    catalogKey: string,
    cardKey: string,
    itemKey: string,
    draft: DownloadUpdateDraft,
  ): Promise<DownloadUpdateConfig>;
  listApps(): Promise<DownloadAppOption[]>;
  listReleases(appId: string, page?: number): Promise<DownloadReleasePage>;
  listChannels(appId: string): Promise<DownloadChannelOption[]>;
}

/** Build the management service on top of one transport. */
export function createDownloadCatalogAdminService(
  transport: DownloadCatalogTransport,
): DownloadCatalogAdminService {
  return {
    async listCatalogs() {
      const payload = await call("listCatalogs", () => transport.downloads.downloadCatalog.list());
      return readItems(payload).map(mapCatalogSummary).filter(isDefined);
    },

    async retrieveCatalog(catalogKey) {
      const payload = await call("retrieveCatalog", () =>
        transport.downloads.downloadCatalog.retrieve(catalogKey));
      return requireCatalog(payload, catalogKey);
    },

    async saveCatalog(catalogKey, draft) {
      const payload = await call("saveCatalog", () =>
        transport.downloads.downloadCatalog.update(
          catalogKey,
          buildCatalogBody(draft),
          idempotencyParams(),
        ));
      return requireCatalog(payload, catalogKey);
    },

    async publishCatalog(catalogKey) {
      const payload = await call("publishCatalog", () =>
        transport.downloads.downloadCatalog.publish(catalogKey));
      return requireCatalog(payload, catalogKey);
    },

    async saveCard(catalogKey, cardKey, draft) {
      const payload = await call("saveCard", () =>
        transport.downloads.downloadCard.update(
          catalogKey,
          cardKey,
          buildCardBody(draft),
          idempotencyParams(),
        ));
      const card = mapCard(payload);
      if (!card) {
        throw new DownloadCatalogAdminError("unknown", "download card response is missing");
      }
      return card;
    },

    async deleteCard(catalogKey, cardKey) {
      await call("deleteCard", () =>
        transport.downloads.downloadCard.delete(catalogKey, cardKey));
    },

    async saveItem(catalogKey, cardKey, itemKey, draft) {
      const payload = await call("saveItem", () =>
        transport.downloads.downloadItem.update(
          catalogKey,
          cardKey,
          itemKey,
          buildItemBody(draft),
          idempotencyParams(),
        ));
      const item = mapItem(payload);
      if (!item) {
        throw new DownloadCatalogAdminError("unknown", "download item response is missing");
      }
      return item;
    },

    async deleteItem(catalogKey, cardKey, itemKey) {
      await call("deleteItem", () =>
        transport.downloads.downloadItem.delete(catalogKey, cardKey, itemKey));
    },

    async saveUpdate(catalogKey, cardKey, itemKey, draft) {
      const payload = await call("saveUpdate", () =>
        transport.downloads.downloadUpdate.update(
          catalogKey,
          cardKey,
          itemKey,
          buildUpdateBody(draft),
          idempotencyParams(),
        ));
      return mapUpdate(payload);
    },

    async listApps() {
      if (!transport.app) {
        return [];
      }
      const payload = await call("listApps", () =>
        transport.app!.list({ page: 1, pageSize: PAGE_SIZE }));
      return readItems(payload).map(mapApp).filter(isDefined);
    },

    async listReleases(appId, page = 1) {
      if (!transport.release) {
        throw new DownloadCatalogAdminError(
          "unavailable",
          "deploy release history is not available",
        );
      }
      const payload = await call("listReleases", () =>
        transport.release!.list(appId, { page, pageSize: RELEASE_PAGE_SIZE }));
      return mapReleasePage(payload, page, RELEASE_PAGE_SIZE);
    },

    async listChannels(appId) {
      if (!transport.channels) {
        return [];
      }
      const payload = await call("listChannels", () => transport.channels!.list(appId));
      return readItems(payload).map(mapChannel).filter(isDefined);
    },
  };
}

let defaultService: DownloadCatalogAdminService | null = null;

/** Shared management service backed by the portal's generated Deploy clients. */
export function getDownloadCatalogAdminService(): DownloadCatalogAdminService {
  if (!defaultService) {
    const backend = getSdkworkDeploymentsBackendSdkClient();
    const app = getSdkworkDeploymentsAppSdkClient();
    defaultService = createDownloadCatalogAdminService({
      app: app.app,
      channels: app.release.channels,
      downloads: {
        downloadCard: backend.downloads.downloadCard,
        downloadCatalog: backend.downloads.downloadCatalog,
        downloadItem: backend.downloads.downloadItem,
        downloadUpdate: backend.downloads.downloadUpdate,
      },
      release: app.release,
    });
  }
  return defaultService;
}

/** Test/extension seam: drop the cached default service. */
export function resetDownloadCatalogAdminService(): void {
  defaultService = null;
}

/* ------------------------------- validation ------------------------------- */

/** Pure catalog form validation. */
export function validateCatalogDraft(
  draft: DownloadCatalogDraft,
  context: {
    existingCatalogKeys?: readonly string[];
    currentCatalogKey?: string;
  } = {},
): DownloadCatalogIssue[] {
  const issues: DownloadCatalogIssue[] = [];
  if (!draft.catalogKey.trim()) {
    issues.push(issue("catalog-key-required", "catalogKey"));
  } else if (!CATALOG_KEY_PATTERN.test(draft.catalogKey.trim())) {
    issues.push(issue("catalog-key-invalid", "catalogKey"));
  } else if (
    draft.catalogKey.trim() !== context.currentCatalogKey
    && (context.existingCatalogKeys ?? []).includes(draft.catalogKey.trim())
  ) {
    issues.push(issue("catalog-key-duplicate", "catalogKey"));
  }
  if (!draft.productKey.trim()) {
    issues.push(issue("product-key-required", "productKey"));
  } else if (!CATALOG_KEY_PATTERN.test(draft.productKey.trim())) {
    issues.push(issue("product-key-invalid", "productKey"));
  }
  if (!draft.productName.trim()) {
    issues.push(issue("product-name-required", "productName"));
  }
  if (!draft.productVersion.trim()) {
    issues.push(issue("product-version-required", "productVersion"));
  }
  if (!DOWNLOAD_CHANNELS.includes(draft.defaultChannelKey)) {
    issues.push(issue("default-channel-invalid", "defaultChannelKey"));
  }
  return issues;
}

/** Pure card form validation. */
export function validateCardDraft(
  draft: DownloadCardDraft,
  context: {
    existingCards?: readonly DownloadCardRecord[];
    currentCardKey?: string;
  } = {},
): DownloadCatalogIssue[] {
  const issues: DownloadCatalogIssue[] = [];
  if (!draft.cardKey.trim()) {
    issues.push(issue("card-key-required", "cardKey"));
  } else if (!CATALOG_KEY_PATTERN.test(draft.cardKey.trim())) {
    issues.push(issue("card-key-invalid", "cardKey"));
  } else if (isDuplicateCardKey(
    context.existingCards ?? [],
    draft.cardKey,
    context.currentCardKey,
  )) {
    issues.push(issue("card-key-duplicate", "cardKey"));
  }
  if (!draft.title.trim()) {
    issues.push(issue("card-title-required", "title"));
  }
  if (draft.sortOrder.trim() !== "" && !isIntegerInRange(draft.sortOrder, -100000, 100000)) {
    issues.push(issue("card-sort-invalid", "sortOrder"));
  }
  return issues;
}

/** Pure installer validation; duplicate targets need the card context. */
export function validateItemDraft(
  draft: DownloadItemDraft,
  context: {
    surface: DownloadSurfaceKind;
    existingItems: readonly DownloadItemRecord[];
    currentItemKey?: string;
  },
): DownloadCatalogIssue[] {
  const issues: DownloadCatalogIssue[] = [];
  if (!draft.itemKey.trim()) {
    issues.push(issue("item-key-required", "itemKey"));
  } else if (!CATALOG_KEY_PATTERN.test(draft.itemKey.trim())) {
    issues.push(issue("item-key-invalid", "itemKey"));
  }
  if (!DOWNLOAD_PLATFORMS.some((platform) => platform.id === draft.platform)) {
    issues.push(issue("item-platform-required", "platform"));
  } else if (!downloadSurfaceSupportsPlatform(context.surface, draft.platform)) {
    issues.push(issue("item-platform-incompatible", "platform"));
  } else if (
    !DOWNLOAD_PLATFORMS
      .find((platform) => platform.id === draft.platform)!
      .architectures.includes(draft.architecture)
  ) {
    issues.push(issue("item-platform-incompatible", "architecture"));
  }
  if (!DOWNLOAD_ARCHITECTURES.includes(draft.architecture)) {
    issues.push(issue("item-architecture-required", "architecture"));
  }
  if (!draft.label.trim()) {
    issues.push(issue("item-label-required", "label"));
  }
  if (!draft.version.trim()) {
    issues.push(issue("item-version-required", "version"));
  }
  if (!draft.disabled) {
    if (draft.sourceKind === "url" && !draft.href.trim()) {
      issues.push(issue("item-source-required", "href"));
    } else if (draft.sourceKind === "url" && !isSafeDownloadHref(draft.href)) {
      issues.push(issue("item-href-invalid", "href"));
    } else if (draft.sourceKind === "drive" && !draft.driveNodeId.trim()) {
      issues.push(issue("item-drive-incomplete", "driveNodeId"));
    }
  }
  if (draft.sizeBytes.trim() !== "" && !isNonNegativeInteger(draft.sizeBytes)) {
    issues.push(issue("item-size-invalid", "sizeBytes"));
  }
  if (
    draft.checksumSha256.trim() !== ""
    && !/^[0-9a-fA-F]{64}$/u.test(draft.checksumSha256.trim())
  ) {
    issues.push(issue("item-checksum-invalid", "checksumSha256"));
  }
  if (draft.sortOrder.trim() !== "" && !isIntegerInRange(draft.sortOrder, -100000, 100000)) {
    issues.push(issue("item-sort-invalid", "sortOrder"));
  }
  const duplicate = context.existingItems.some((item) =>
    item.itemKey !== (context.currentItemKey ?? draft.itemKey.trim())
    && item.platform === draft.platform
    && item.architecture === draft.architecture);
  if (duplicate) {
    issues.push(issue("item-target-duplicate", "architecture"));
  }
  if (
    context.existingItems.some((item) =>
      item.itemKey === draft.itemKey.trim()
      && item.itemKey !== (context.currentItemKey ?? ""))
  ) {
    issues.push(issue("item-key-duplicate", "itemKey"));
  }
  return issues;
}

/** Pure update form validation. */
export function validateUpdateDraft(draft: DownloadUpdateDraft): DownloadCatalogIssue[] {
  const issues: DownloadCatalogIssue[] = [];
  if (!isIntegerInRange(draft.checkIntervalMinutes, 1, 1440)) {
    issues.push(issue("update-interval-invalid", "checkIntervalMinutes"));
  }
  if (!isIntegerInRange(draft.rolloutPercentage, 0, 100)) {
    issues.push(issue("update-rollout-invalid", "rolloutPercentage"));
  }
  if (
    draft.minimumSupportedVersion.trim() !== ""
    && !VERSION_PATTERN.test(draft.minimumSupportedVersion.trim())
  ) {
    issues.push(issue("update-version-invalid", "minimumSupportedVersion"));
  }
  if (draft.enabled && draft.provider === "generic" && !draft.feedUrl.trim()) {
    issues.push(issue("update-feed-required", "feedUrl"));
  }
  if (
    draft.enabled
    && draft.provider === "github"
    && (!draft.githubOwner.trim() || !draft.githubRepo.trim())
  ) {
    issues.push(issue("update-github-required", "githubOwner"));
  }
  if (draft.enabled && draft.provider === "deployments" && !draft.channelId.trim()) {
    issues.push(issue("update-channel-required", "channelId"));
  }
  if (
    draft.enabled
    && (draft.allowedChannels.length === 0
      || !draft.allowedChannels.includes(draft.channelKey))
  ) {
    issues.push(issue("update-channel-required", "allowedChannels"));
  }
  return issues;
}

/** `true` when the value is a usable public download URL. */
export function isSafeDownloadHref(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return false;
  }
  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//") && !/\s/u.test(trimmed);
  }
  try {
    const url = new URL(trimmed);
    return (url.protocol === "http:" || url.protocol === "https:") && url.hostname !== "";
  } catch {
    return false;
  }
}

/** Normalize a pasted URL: bare hosts get https, allowed paths stay as-is. */
export function normalizeDownloadHref(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith("/") || /^[a-z][a-z0-9+.-]*:/iu.test(trimmed)) {
    return trimmed;
  }
  return /^[^\s/]+\.[^\s/]+/u.test(trimmed) ? `https://${trimmed}` : trimmed;
}

/* --------------------------------- drafts --------------------------------- */

export function emptyCatalogDraft(): DownloadCatalogDraft {
  return {
    appId: "",
    catalogKey: "",
    defaultChannelKey: "stable",
    productKey: "",
    productName: "",
    productVersion: "",
  };
}

export function catalogDraftFrom(catalog: DownloadCatalogRecord): DownloadCatalogDraft {
  return {
    appId: catalog.appId ?? "",
    catalogKey: catalog.catalogKey,
    defaultChannelKey: catalog.defaultChannelKey,
    productKey: catalog.productKey,
    productName: catalog.productName,
    productVersion: catalog.productVersion,
  };
}

export function emptyCardDraft(surface: DownloadSurfaceKind = "desktop"): DownloadCardDraft {
  const preset = DOWNLOAD_SURFACE_PRESETS.find((entry) => entry.id === surface);
  return {
    badge: "",
    cardKey: "",
    description: "",
    hidden: false,
    icon: "",
    kind: preset?.id ?? "generic",
    primaryStrategy: "detected-platform",
    sortOrder: "0",
    title: "",
    tone: "",
  };
}

export function cardDraftFrom(card: DownloadCardRecord): DownloadCardDraft {
  return {
    badge: card.badge ?? "",
    cardKey: card.cardKey,
    description: card.description ?? "",
    hidden: card.hidden,
    icon: card.icon ?? "",
    kind: card.kind || resolveDownloadSurface(card.kind),
    primaryStrategy: card.primaryStrategy,
    sortOrder: String(card.sortOrder),
    title: card.title,
    tone: card.tone ?? "",
  };
}

export function emptyItemDraft(surface: DownloadSurfaceKind = "desktop"): DownloadItemDraft {
  const preset = DOWNLOAD_SURFACE_PRESETS.find((entry) => entry.id === surface)
    ?? DOWNLOAD_SURFACE_PRESETS[DOWNLOAD_SURFACE_PRESETS.length - 1]!;
  return {
    architecture: preset.defaultArchitecture,
    artifactId: "",
    checksumSha256: "",
    disabled: false,
    driveNodeId: "",
    driveShareToken: "",
    driveSpaceId: "",
    fileName: "",
    href: "",
    itemKey: "",
    label: "",
    packageId: "",
    platform: preset.defaultPlatform,
    primaryAction: false,
    releaseTag: "",
    sizeBytes: "",
    sortOrder: "0",
    sourceKind: "url",
    unavailableLabel: "",
    version: "",
  };
}

export function itemDraftFrom(item: DownloadItemRecord): DownloadItemDraft {
  const source = readDownloadSource(item.downloadSource);
  return {
    architecture: item.architecture,
    artifactId: item.artifactId ?? "",
    checksumSha256: item.checksumSha256 ?? "",
    disabled: item.disabled,
    driveNodeId: source.driveNodeId,
    driveShareToken: source.driveShareToken,
    driveSpaceId: source.driveSpaceId,
    fileName: item.fileName ?? "",
    href: source.href,
    itemKey: item.itemKey,
    label: item.label,
    packageId: item.packageId ?? "",
    platform: item.platform,
    primaryAction: item.primaryAction,
    releaseTag: item.releaseTag ?? "",
    sizeBytes: item.sizeBytes ?? "",
    sortOrder: String(item.sortOrder),
    sourceKind: source.kind,
    unavailableLabel: item.unavailableLabel ?? "",
    version: item.version ?? "",
  };
}

export function emptyUpdateDraft(channel: DownloadChannelKey = "stable"): DownloadUpdateDraft {
  return {
    allowDowngrade: false,
    allowedChannels: [channel],
    allowPrerelease: false,
    channelFile: "",
    channelId: "",
    channelKey: channel,
    checkIntervalMinutes: "10",
    enabled: true,
    feedUrl: "",
    githubOwner: "",
    githubRepo: "",
    minimumSupportedVersion: "",
    provider: "deployments",
    releaseNotesUrl: "",
    rolloutPercentage: "100",
  };
}

export function updateDraftFrom(
  update: DownloadUpdateConfig | undefined,
  fallbackChannel: DownloadChannelKey,
): DownloadUpdateDraft {
  if (!update) {
    return emptyUpdateDraft(fallbackChannel);
  }
  return {
    allowDowngrade: update.allowDowngrade,
    allowedChannels: update.allowedChannels.length > 0
      ? [...update.allowedChannels]
      : [update.channelKey],
    allowPrerelease: update.allowPrerelease,
    channelFile: update.channelFile ?? "",
    channelId: update.channelId ?? "",
    channelKey: update.channelKey,
    checkIntervalMinutes: String(update.checkIntervalMinutes),
    enabled: update.enabled,
    feedUrl: update.feedUrl ?? "",
    githubOwner: update.githubOwner ?? "",
    githubRepo: update.githubRepo ?? "",
    minimumSupportedVersion: update.minimumSupportedVersion ?? "",
    provider: update.provider,
    releaseNotesUrl: update.releaseNotesUrl ?? "",
    rolloutPercentage: String(update.rolloutPercentage),
  };
}

/* --------------------------------- bodies --------------------------------- */

export function buildCatalogBody(draft: DownloadCatalogDraft): Record<string, unknown> {
  return {
    productKey: draft.productKey.trim(),
    productName: draft.productName.trim(),
    productVersion: draft.productVersion.trim(),
    defaultChannelKey: draft.defaultChannelKey,
    ...(draft.appId.trim() ? { appId: draft.appId.trim() } : {}),
  };
}

export function buildCardBody(draft: DownloadCardDraft): Record<string, unknown> {
  return {
    badge: draft.badge.trim(),
    description: draft.description.trim(),
    hidden: draft.hidden,
    icon: draft.icon.trim(),
    kind: draft.kind,
    primaryStrategy: draft.primaryStrategy,
    sortOrder: toInteger(draft.sortOrder, 0),
    title: draft.title.trim(),
    tone: draft.tone.trim(),
  };
}

export function buildItemBody(draft: DownloadItemDraft): Record<string, unknown> {
  return {
    architecture: draft.architecture,
    artifactId: draft.artifactId.trim(),
    checksumSha256: draft.checksumSha256.trim(),
    disabled: draft.disabled,
    downloadSource: buildDownloadSource(draft),
    fileName: draft.fileName.trim(),
    label: draft.label.trim(),
    packageId: draft.packageId.trim(),
    platform: draft.platform,
    primaryAction: draft.primaryAction,
    releaseTag: draft.releaseTag.trim(),
    // The Deploy contract carries `sizeBytes` as a decimal string (int64 wire
    // contract); the generated request type is wider, so the body is kept in
    // the contract's string shape rather than sending a JSON number.
    sizeBytes: draft.sizeBytes.trim() === "" ? undefined : draft.sizeBytes.trim(),
    sortOrder: toInteger(draft.sortOrder, 0),
    unavailableLabel: draft.unavailableLabel.trim(),
    version: draft.version.trim(),
  };
}

export function buildUpdateBody(draft: DownloadUpdateDraft): Record<string, unknown> {
  return {
    allowDowngrade: draft.allowDowngrade,
    allowedChannels: [...draft.allowedChannels],
    allowPrerelease: draft.allowPrerelease,
    channelFile: draft.channelFile.trim(),
    channelId: draft.channelId.trim(),
    channelKey: draft.channelKey,
    checkIntervalMinutes: toInteger(draft.checkIntervalMinutes, 10),
    enabled: draft.enabled,
    feedUrl: draft.feedUrl.trim(),
    githubOwner: draft.githubOwner.trim(),
    githubRepo: draft.githubRepo.trim(),
    minimumSupportedVersion: draft.minimumSupportedVersion.trim(),
    provider: draft.provider,
    releaseNotesUrl: draft.releaseNotesUrl.trim(),
    rolloutPercentage: toInteger(draft.rolloutPercentage, 100),
  };
}

export function buildDownloadSource(draft: DownloadItemDraft): Record<string, unknown> {
  if (draft.sourceKind === "drive") {
    if (!draft.driveNodeId.trim()) {
      return {};
    }
    return {
      drive: {
        ...(draft.driveSpaceId.trim() ? { spaceId: draft.driveSpaceId.trim() } : {}),
        nodeId: draft.driveNodeId.trim(),
        ...(draft.driveShareToken.trim() ? { shareToken: draft.driveShareToken.trim() } : {}),
      },
    };
  }
  const href = normalizeDownloadHref(draft.href);
  return href ? { href } : {};
}

/* --------------------------------- mapping -------------------------------- */

export function mapCatalogSummary(value: unknown): DownloadCatalogSummaryRecord | undefined {
  const record = asRecord(value);
  const catalogKey = readString(record, "catalogKey");
  if (!catalogKey) {
    return undefined;
  }
  return {
    ...(readString(record, "appId") ? { appId: readString(record, "appId") } : {}),
    catalogKey,
    id: readString(record, "id") || catalogKey,
    productKey: readString(record, "productKey"),
    productName: readString(record, "productName") || catalogKey,
    productVersion: readString(record, "productVersion"),
    status: normalizeCatalogStatus(readString(record, "status")),
    revision: readString(record, "revision") || "1",
    ...(readString(record, "publishedAt") ? { publishedAt: readString(record, "publishedAt") } : {}),
    updatedAt: readString(record, "updatedAt"),
    version: readString(record, "version") || "1",
  };
}

export function mapCatalog(value: unknown): DownloadCatalogRecord | undefined {
  const record = asRecord(value);
  const catalogKey = readString(record, "catalogKey");
  if (!catalogKey) {
    return undefined;
  }
  return {
    ...(readString(record, "appId") ? { appId: readString(record, "appId") } : {}),
    cards: readItems(record.cards).map(mapCard).filter(isDefined),
    catalogKey,
    createdAt: readString(record, "createdAt"),
    defaultChannelKey: normalizeChannelKey(readString(record, "defaultChannelKey")),
    id: readString(record, "id") || catalogKey,
    productKey: readString(record, "productKey"),
    productName: readString(record, "productName") || catalogKey,
    productVersion: readString(record, "productVersion"),
    ...(readString(record, "publishedAt") ? { publishedAt: readString(record, "publishedAt") } : {}),
    revision: readString(record, "revision") || "1",
    status: normalizeCatalogStatus(readString(record, "status")),
    updatedAt: readString(record, "updatedAt"),
    version: readString(record, "version") || "1",
  };
}

function requireCatalog(value: unknown, catalogKey: string): DownloadCatalogRecord {
  const catalog = mapCatalog(value);
  if (!catalog) {
    throw new DownloadCatalogAdminError("unknown", `download catalog ${catalogKey} has no key`);
  }
  return catalog;
}

export function mapCard(value: unknown): DownloadCardRecord | undefined {
  const record = asRecord(value);
  const cardKey = readString(record, "cardKey");
  if (!cardKey) {
    return undefined;
  }
  return {
    badge: readString(record, "badge"),
    cardKey,
    description: readString(record, "description"),
    hidden: readBoolean(record, "hidden") ?? false,
    icon: readString(record, "icon"),
    id: readString(record, "id") || cardKey,
    items: readItems(record.items).map(mapItem).filter(isDefined),
    kind: readString(record, "kind"),
    primaryStrategy: normalizePrimaryStrategy(readString(record, "primaryStrategy")),
    sortOrder: readNumber(record, "sortOrder") ?? 0,
    title: readString(record, "title") || cardKey,
    tone: readString(record, "tone"),
  };
}

export function mapItem(value: unknown): DownloadItemRecord | undefined {
  const record = asRecord(value);
  const itemKey = readString(record, "itemKey");
  if (!itemKey) {
    return undefined;
  }
  return {
    architecture: normalizeArchitecture(readString(record, "architecture")),
    artifactId: readString(record, "artifactId") || undefined,
    checksumSha256: readString(record, "checksumSha256") || undefined,
    disabled: readBoolean(record, "disabled") ?? false,
    downloadSource: asRecord(record.downloadSource),
    fileName: readString(record, "fileName") || undefined,
    id: readString(record, "id") || itemKey,
    itemKey,
    label: readString(record, "label") || itemKey,
    packageId: readString(record, "packageId") || undefined,
    platform: normalizePlatform(readString(record, "platform")),
    primaryAction: readBoolean(record, "primaryAction") ?? false,
    releaseTag: readString(record, "releaseTag") || undefined,
    sizeBytes: readString(record, "sizeBytes") || undefined,
    sortOrder: readNumber(record, "sortOrder") ?? 0,
    unavailableLabel: readString(record, "unavailableLabel") || undefined,
    ...(record.update === undefined ? {} : { update: mapUpdate(record.update) }),
    version: readString(record, "version") || undefined,
  };
}

export function mapUpdate(value: unknown): DownloadUpdateConfig {
  const record = asRecord(value);
  const channelKey = normalizeChannelKey(readString(record, "channelKey"));
  const allowed = readItems(record.allowedChannels)
    .map((entry) => (typeof entry === "string" ? normalizeChannelKey(entry) : undefined))
    .filter(isDefined);
  return {
    allowDowngrade: readBoolean(record, "allowDowngrade") ?? false,
    allowedChannels: allowed.length > 0 ? allowed : [channelKey],
    allowPrerelease: readBoolean(record, "allowPrerelease") ?? false,
    channelFile: readString(record, "channelFile") || undefined,
    channelId: readString(record, "channelId") || undefined,
    channelKey,
    checkIntervalMinutes: readNumber(record, "checkIntervalMinutes") ?? 10,
    enabled: readBoolean(record, "enabled") ?? true,
    feedUrl: readString(record, "feedUrl") || undefined,
    githubOwner: readString(record, "githubOwner") || undefined,
    githubRepo: readString(record, "githubRepo") || undefined,
    minimumSupportedVersion: readString(record, "minimumSupportedVersion") || undefined,
    provider: normalizeProvider(readString(record, "provider")),
    releaseNotesUrl: readString(record, "releaseNotesUrl") || undefined,
    rolloutPercentage: readNumber(record, "rolloutPercentage") ?? 100,
  };
}

export function mapApp(value: unknown): DownloadAppOption | undefined {
  const record = asRecord(value);
  const id = readString(record, "id");
  if (!id) {
    return undefined;
  }
  return {
    ...(readString(record, "appKind") ? { appKind: readString(record, "appKind") } : {}),
    id,
    name: readString(record, "name", "slug") || id,
    ...(readString(record, "slug") ? { slug: readString(record, "slug") } : {}),
  };
}

export function mapReleasePage(value: unknown, page: number, pageSize: number): DownloadReleasePage {
  const record = asRecord(value);
  const pageInfo = asRecord(record.pageInfo);
  const items = readItems(value).map(mapRelease).filter(isDefined);
  const totalItems = readCount(pageInfo, "totalItems");
  const resolvedPage = Math.max(1, readNumber(pageInfo, "page") ?? page);
  const resolvedPageSize = Math.max(1, readNumber(pageInfo, "pageSize") ?? pageSize);
  return {
    items,
    pageInfo: {
      hasMore: readBoolean(pageInfo, "hasMore")
        ?? (totalItems === undefined
          ? items.length >= resolvedPageSize
          : resolvedPage * resolvedPageSize < totalItems),
      page: resolvedPage,
      pageSize: resolvedPageSize,
      ...(totalItems === undefined ? {} : { totalItems }),
    },
  };
}

function mapRelease(value: unknown): DownloadReleaseRecord | undefined {
  const record = asRecord(value);
  const id = readString(record, "id");
  if (!id) {
    return undefined;
  }
  return {
    buildNumber: readString(record, "buildNumber"),
    createdAt: readString(record, "createdAt"),
    id,
    ...(readString(record, "platformTargetId")
      ? { platformTargetId: readString(record, "platformTargetId") }
      : {}),
    releaseStatus: readString(record, "releaseStatus").toUpperCase() || "UNKNOWN",
    semanticVersion: readString(record, "semanticVersion") || id,
  };
}

function mapChannel(value: unknown): DownloadChannelOption | undefined {
  const record = asRecord(value);
  const id = readString(record, "id");
  if (!id) {
    return undefined;
  }
  return {
    ...(readString(record, "currentReleaseVersion")
      ? { currentReleaseVersion: readString(record, "currentReleaseVersion") }
      : {}),
    channelKey: readString(record, "channelKey") || "stable",
    id,
  };
}

/* -------------------------------- failures -------------------------------- */

export function classifyDownloadCatalogError(error: unknown): DownloadCatalogErrorKind {
  if (error instanceof DownloadCatalogAdminError) {
    return error.kind;
  }
  const record = asRecord(error);
  const status = readNumber(record, "status", "statusCode");
  if (status === 401) {
    return "unauthorized";
  }
  if (status === 403) {
    return "forbidden";
  }
  if (status === 404) {
    return "not-found";
  }
  if (status === 409) {
    return "conflict";
  }
  if (status === 400 || status === 422) {
    return "validation";
  }
  if (status === 501 || status === 502 || status === 503 || status === 504) {
    return "unavailable";
  }
  const message = readString(record, "message", "detail", "title").toLowerCase();
  if (
    message.includes("failed to fetch")
    || message.includes("networkerror")
    || message.includes("network error")
    || message.includes("timeout")
    || message.includes("offline")
  ) {
    return "unavailable";
  }
  return "unknown";
}

export function isDownloadCatalogForbidden(error: unknown): boolean {
  const kind = classifyDownloadCatalogError(error);
  return kind === "forbidden" || kind === "unauthorized";
}

export function isDownloadCatalogUnavailable(error: unknown): boolean {
  return classifyDownloadCatalogError(error) === "unavailable";
}

/* -------------------------------- helpers --------------------------------- */

function call<T>(operation: string, run: () => Promise<T>): Promise<T> {
  return run().catch((error: unknown) => {
    throw normalizeError(operation, error);
  });
}

function normalizeError(operation: string, error: unknown): DownloadCatalogAdminError {
  if (error instanceof DownloadCatalogAdminError) {
    return error;
  }
  const record = asRecord(error);
  const status = readNumber(record, "status", "statusCode");
  const message = readString(record, "message", "detail", "title")
    || `download catalog ${operation} failed`;
  if (status === 401) {
    return new DownloadCatalogAdminError("unauthorized", message, status);
  }
  if (status === 403) {
    return new DownloadCatalogAdminError("forbidden", message, status);
  }
  if (status === 404) {
    return new DownloadCatalogAdminError("not-found", message, status);
  }
  if (status === 409) {
    return new DownloadCatalogAdminError("conflict", message, status);
  }
  if (status === 400 || status === 422) {
    return new DownloadCatalogAdminError("validation", message, status);
  }
  if (status === 501 || status === 502 || status === 503 || status === 504) {
    return new DownloadCatalogAdminError("unavailable", message, status);
  }
  const lower = message.toLowerCase();
  if (
    lower.includes("failed to fetch")
    || lower.includes("networkerror")
    || lower.includes("network error")
    || lower.includes("timeout")
    || lower.includes("offline")
  ) {
    return new DownloadCatalogAdminError("unavailable", message, status);
  }
  return new DownloadCatalogAdminError("unknown", message, status);
}

function idempotencyParams(): { idempotencyKey: string } {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return { idempotencyKey: cryptoApi.randomUUID() };
  }
  return {
    idempotencyKey: `download-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
  };
}

function readDownloadSource(value: Record<string, unknown>): {
  kind: DownloadSourceKind;
  href: string;
  driveNodeId: string;
  driveSpaceId: string;
  driveShareToken: string;
} {
  const drive = asRecord(value.drive);
  if (Object.keys(drive).length > 0) {
    return {
      driveNodeId: readString(drive, "nodeId"),
      driveShareToken: readString(drive, "shareToken"),
      driveSpaceId: readString(drive, "spaceId"),
      href: "",
      kind: "drive",
    };
  }
  return {
    driveNodeId: "",
    driveShareToken: "",
    driveSpaceId: "",
    href: readString(value, "href"),
    kind: "url",
  };
}

function issue(code: DownloadCatalogIssueCode, field: string): DownloadCatalogIssue {
  return { code, field };
}

function resolveSurfaceFromCard(card: DownloadCardRecord): DownloadSurfaceKind {
  return resolveDownloadSurface(card.kind);
}

function isIntegerInRange(value: string, min: number, max: number): boolean {
  const parsed = Number(value.trim());
  return value.trim() !== ""
    && Number.isInteger(parsed)
    && parsed >= min
    && parsed <= max;
}

function isNonNegativeInteger(value: string): boolean {
  return /^[0-9]+$/u.test(value.trim());
}

function toInteger(value: string, fallback: number): number {
  const parsed = Number(value.trim());
  return value.trim() !== "" && Number.isInteger(parsed) ? parsed : fallback;
}

function normalizeCatalogStatus(value: string): DownloadCatalogStatus {
  const normalized = value.trim().toUpperCase();
  return normalized === "PUBLISHED" || normalized === "ARCHIVED" ? normalized : "DRAFT";
}

function normalizeChannelKey(value: string): DownloadChannelKey {
  return value.trim().toLowerCase() === "nightly" ? "nightly" : "stable";
}

function normalizeProvider(value: string): DownloadUpdateProvider {
  const normalized = value.trim().toLowerCase();
  return DOWNLOAD_UPDATE_PROVIDERS.includes(normalized as DownloadUpdateProvider)
    ? (normalized as DownloadUpdateProvider)
    : "deployments";
}

function normalizePrimaryStrategy(value: string): DownloadPrimaryStrategy {
  return value.trim().toLowerCase() === "first-available"
    ? "first-available"
    : "detected-platform";
}

function normalizePlatform(value: string): DownloadPlatform {
  const normalized = value.trim().toLowerCase();
  return DOWNLOAD_PLATFORMS.some((platform) => platform.id === normalized)
    ? (normalized as DownloadPlatform)
    : "generic";
}

function normalizeArchitecture(value: string): DownloadArchitecture {
  const normalized = value.trim().toLowerCase();
  return DOWNLOAD_ARCHITECTURES.includes(normalized as DownloadArchitecture)
    ? (normalized as DownloadArchitecture)
    : "universal";
}

function readItems(payload: unknown): readonly unknown[] {
  if (Array.isArray(payload)) {
    return payload;
  }
  const record = asRecord(payload);
  if (Array.isArray(record.items)) {
    return record.items;
  }
  const data = asRecord(record.data);
  return Array.isArray(data.items) ? data.items : [];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readString(record: Record<string, unknown>, ...keys: readonly string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim() !== "") {
      return value.trim();
    }
  }
  return "";
}

function readNumber(record: Record<string, unknown>, ...keys: readonly string[]): number | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      return value;
    }
    if (typeof value === "string" && /^-?[0-9]+$/u.test(value.trim())) {
      return Number(value);
    }
  }
  return undefined;
}

function readCount(record: Record<string, unknown>, ...keys: readonly string[]): number | undefined {
  const value = readNumber(record, ...keys);
  return value !== undefined && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

function readBoolean(record: Record<string, unknown>, ...keys: readonly string[]): boolean | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "boolean") {
      return value;
    }
  }
  return undefined;
}

function isDefined<T>(value: T | undefined): value is T {
  return value !== undefined;
}

/** Kept for the UI: total installers in a catalog. */
export function countDownloadInstallers(catalog: DownloadCatalogRecord | undefined): number {
  return catalog?.cards.reduce((total, card) => total + card.items.length, 0) ?? 0;
}

/** Distinct platforms present in a catalog, in platform order. */
export function listDownloadPlatforms(catalog: DownloadCatalogRecord | undefined): DownloadPlatform[] {
  const present = new Set<DownloadPlatform>();
  for (const card of catalog?.cards ?? []) {
    for (const item of card.items) {
      present.add(item.platform);
    }
  }
  return DOWNLOAD_PLATFORMS
    .map((platform) => platform.id)
    .filter((platform) => present.has(platform));
}

/** Number of installers with an enabled update feed. */
export function countEnabledUpdates(catalog: DownloadCatalogRecord | undefined): number {
  return catalog?.cards.reduce(
    (total, card) => total + card.items.filter((item) => item.update?.enabled === true).length,
    0,
  ) ?? 0;
}

/** `true` when a card key is already used by another card. */
export function isDuplicateCardKey(
  cards: readonly DownloadCardRecord[],
  cardKey: string,
  currentCardKey?: string,
): boolean {
  const normalized = cardKey.trim();
  return cards.some((card) => card.cardKey === normalized && card.cardKey !== currentCardKey);
}

/** Surface preset for a card; exported so the page can label items consistently. */
export function cardSurface(card: DownloadCardRecord): DownloadSurfaceKind {
  return resolveSurfaceFromCard(card);
}
