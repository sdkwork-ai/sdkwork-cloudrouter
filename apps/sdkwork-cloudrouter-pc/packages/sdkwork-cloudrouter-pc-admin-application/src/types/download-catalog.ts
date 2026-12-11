/**
 * Update & download management vocabulary.
 *
 * One download catalog describes one product: its cards group the product
 * surfaces an operator publishes (desktop, mobile, container image, mini
 * program, ...), and each card owns the installers for one platform/CPU
 * architecture pair. Every installer may carry its own update feed, which is
 * what lets a Windows x64 build and an arm64 macOS build follow different
 * channels, rollout percentages and support floors.
 *
 * The wire contract is owned by the Deploy backend
 * (`deploy.downloads.read|write`). These types are the console's normalized
 * view of it: enums are closed so a newer backend value still renders, and the
 * editor drafts keep numbers as strings while the operator is typing.
 */

/** Catalog lifecycle. Only a published catalog is readable by the public site. */
export type DownloadCatalogStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

/** Update channel keys accepted by the download update configuration. */
export type DownloadChannelKey = "nightly" | "stable";

/** Installer platform. */
export type DownloadPlatform =
  | "windows"
  | "macos"
  | "linux"
  | "android"
  | "ios"
  | "harmonyos"
  | "docker"
  | "helm"
  | "generic";

/** Installer CPU architecture. `universal` covers a fat/universal binary. */
export type DownloadArchitecture = "x64" | "arm64" | "universal";

/** Update provider behind one installer's feed. */
export type DownloadUpdateProvider = "deployments" | "generic" | "github" | "none";

/** How a card picks its primary button. */
export type DownloadPrimaryStrategy = "detected-platform" | "first-available";

/** Product surface preset for a card. Card `kind` itself is a free string. */
export type DownloadSurfaceKind = "desktop" | "mobile" | "container" | "image" | "mini-program" | "generic";

/** Where an installer's bytes live. */
export type DownloadSourceKind = "url" | "drive";

/** A closed issue code the editor and the service share. */
export type DownloadCatalogIssueCode =
  | "catalog-key-required"
  | "catalog-key-invalid"
  | "catalog-key-duplicate"
  | "product-key-required"
  | "product-key-invalid"
  | "product-name-required"
  | "product-version-required"
  | "default-channel-invalid"
  | "card-key-required"
  | "card-key-invalid"
  | "card-key-duplicate"
  | "card-title-required"
  | "card-sort-invalid"
  | "item-key-required"
  | "item-key-invalid"
  | "item-key-duplicate"
  | "item-platform-required"
  | "item-architecture-required"
  | "item-platform-incompatible"
  | "item-label-required"
  | "item-version-required"
  | "item-source-required"
  | "item-href-invalid"
  | "item-drive-incomplete"
  | "item-size-invalid"
  | "item-checksum-invalid"
  | "item-sort-invalid"
  | "item-target-duplicate"
  | "update-interval-invalid"
  | "update-rollout-invalid"
  | "update-feed-required"
  | "update-github-required"
  | "update-channel-required"
  | "update-version-invalid";

/** One validation issue, attributed to a field of the active draft. */
export interface DownloadCatalogIssue {
  code: DownloadCatalogIssueCode;
  field: string;
}

/** One update configuration. */
export interface DownloadUpdateConfig {
  enabled: boolean;
  provider: DownloadUpdateProvider;
  feedUrl?: string;
  githubOwner?: string;
  githubRepo?: string;
  channelId?: string;
  channelKey: DownloadChannelKey;
  channelFile?: string;
  allowedChannels: DownloadChannelKey[];
  allowPrerelease: boolean;
  allowDowngrade: boolean;
  minimumSupportedVersion?: string;
  checkIntervalMinutes: number;
  rolloutPercentage: number;
  releaseNotesUrl?: string;
}

/** One installer. */
export interface DownloadItemRecord {
  id: string;
  itemKey: string;
  platform: DownloadPlatform;
  architecture: DownloadArchitecture;
  label: string;
  fileName?: string;
  version?: string;
  releaseTag?: string;
  packageId?: string;
  artifactId?: string;
  downloadSource: Record<string, unknown>;
  sizeBytes?: string;
  checksumSha256?: string;
  primaryAction: boolean;
  disabled: boolean;
  unavailableLabel?: string;
  sortOrder: number;
  update?: DownloadUpdateConfig;
}

/** One surface card. */
export interface DownloadCardRecord {
  id: string;
  cardKey: string;
  title: string;
  description?: string;
  icon?: string;
  tone?: string;
  kind?: string;
  badge?: string;
  primaryStrategy: DownloadPrimaryStrategy;
  hidden: boolean;
  sortOrder: number;
  items: DownloadItemRecord[];
}

/** One catalog as the editor reads it. */
export interface DownloadCatalogRecord {
  id: string;
  catalogKey: string;
  appId?: string;
  productKey: string;
  productName: string;
  productVersion: string;
  defaultChannelKey: DownloadChannelKey;
  status: DownloadCatalogStatus;
  revision: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  version: string;
  cards: DownloadCardRecord[];
}

/** A catalog list row. */
export interface DownloadCatalogSummaryRecord {
  id: string;
  catalogKey: string;
  /** Deploy application the catalog is linked to, when the list payload carries it. */
  appId?: string;
  productKey: string;
  productName: string;
  productVersion: string;
  status: DownloadCatalogStatus;
  revision: string;
  publishedAt?: string;
  updatedAt: string;
  version: string;
}

/** A deploy application an operator can link the catalog to. */
export interface DownloadAppOption {
  id: string;
  name: string;
  slug?: string;
  appKind?: string;
}

/** A deploy release row used by the version history. */
export interface DownloadReleaseRecord {
  id: string;
  semanticVersion: string;
  buildNumber: string;
  releaseStatus: string;
  createdAt: string;
  platformTargetId?: string;
}

/** Release page window. */
export interface DownloadReleasePage {
  items: DownloadReleaseRecord[];
  pageInfo: {
    page: number;
    pageSize: number;
    totalItems?: number;
    hasMore: boolean;
  };
}

/** A release channel option for the update configuration. */
export interface DownloadChannelOption {
  id: string;
  channelKey: string;
  currentReleaseVersion?: string;
}

/** Catalog create/edit draft. */
export interface DownloadCatalogDraft {
  catalogKey: string;
  productKey: string;
  productName: string;
  productVersion: string;
  defaultChannelKey: DownloadChannelKey;
  appId: string;
}

/** Card create/edit draft. */
export interface DownloadCardDraft {
  cardKey: string;
  title: string;
  description: string;
  icon: string;
  tone: string;
  kind: DownloadSurfaceKind | string;
  badge: string;
  primaryStrategy: DownloadPrimaryStrategy;
  hidden: boolean;
  sortOrder: string;
}

/** Installer create/edit draft. */
export interface DownloadItemDraft {
  itemKey: string;
  platform: DownloadPlatform;
  architecture: DownloadArchitecture;
  label: string;
  fileName: string;
  version: string;
  releaseTag: string;
  packageId: string;
  artifactId: string;
  sourceKind: DownloadSourceKind;
  href: string;
  driveSpaceId: string;
  driveNodeId: string;
  driveShareToken: string;
  sizeBytes: string;
  checksumSha256: string;
  primaryAction: boolean;
  disabled: boolean;
  unavailableLabel: string;
  sortOrder: string;
}

/** Update configuration draft. Numbers stay strings while the operator types. */
export interface DownloadUpdateDraft {
  enabled: boolean;
  provider: DownloadUpdateProvider;
  feedUrl: string;
  githubOwner: string;
  githubRepo: string;
  channelId: string;
  channelKey: DownloadChannelKey;
  channelFile: string;
  allowedChannels: DownloadChannelKey[];
  allowPrerelease: boolean;
  allowDowngrade: boolean;
  minimumSupportedVersion: string;
  checkIntervalMinutes: string;
  rolloutPercentage: string;
  releaseNotesUrl: string;
}

/** One platform option with its translatable message key. */
export interface DownloadPlatformDefinition {
  id: DownloadPlatform;
  /** Platforms a packaged mobile/mini-program builder can emit. */
  architectures: readonly DownloadArchitecture[];
}

/** One surface preset: the platforms and defaults the editor offers. */
export interface DownloadSurfacePreset {
  id: DownloadSurfaceKind;
  platforms: readonly DownloadPlatform[];
  defaultPlatform: DownloadPlatform;
  defaultArchitecture: DownloadArchitecture;
}

export const DOWNLOAD_CATALOG_STATUSES: readonly DownloadCatalogStatus[] = [
  "DRAFT",
  "PUBLISHED",
  "ARCHIVED",
];

export const DOWNLOAD_CHANNELS: readonly DownloadChannelKey[] = ["nightly", "stable"];

export const DOWNLOAD_PLATFORMS: readonly DownloadPlatformDefinition[] = [
  { architectures: ["x64", "arm64", "universal"], id: "windows" },
  { architectures: ["x64", "arm64", "universal"], id: "macos" },
  { architectures: ["x64", "arm64", "universal"], id: "linux" },
  { architectures: ["x64", "arm64", "universal"], id: "android" },
  { architectures: ["arm64", "universal"], id: "ios" },
  { architectures: ["arm64", "universal"], id: "harmonyos" },
  { architectures: ["x64", "arm64", "universal"], id: "docker" },
  { architectures: ["x64", "arm64", "universal"], id: "helm" },
  { architectures: ["x64", "arm64", "universal"], id: "generic" },
];

export const DOWNLOAD_ARCHITECTURES: readonly DownloadArchitecture[] = [
  "x64",
  "arm64",
  "universal",
];

export const DOWNLOAD_UPDATE_PROVIDERS: readonly DownloadUpdateProvider[] = [
  "deployments",
  "generic",
  "github",
  "none",
];

export const DOWNLOAD_PRIMARY_STRATEGIES: readonly DownloadPrimaryStrategy[] = [
  "detected-platform",
  "first-available",
];

export const DOWNLOAD_SURFACE_PRESETS: readonly DownloadSurfacePreset[] = [
  {
    defaultArchitecture: "x64",
    defaultPlatform: "windows",
    id: "desktop",
    platforms: ["windows", "macos", "linux"],
  },
  {
    defaultArchitecture: "arm64",
    defaultPlatform: "android",
    id: "mobile",
    platforms: ["android", "ios", "harmonyos"],
  },
  {
    defaultArchitecture: "x64",
    defaultPlatform: "docker",
    id: "container",
    platforms: ["docker", "helm"],
  },
  {
    defaultArchitecture: "x64",
    defaultPlatform: "docker",
    id: "image",
    platforms: ["docker"],
  },
  {
    defaultArchitecture: "universal",
    defaultPlatform: "generic",
    id: "mini-program",
    platforms: ["generic"],
  },
  {
    defaultArchitecture: "universal",
    defaultPlatform: "generic",
    id: "generic",
    platforms: DOWNLOAD_PLATFORMS.map((platform) => platform.id),
  },
];

/** Resolve the preset for a stored card kind; unknown kinds are generic. */
export function resolveDownloadSurface(preset: string | undefined): DownloadSurfaceKind {
  return DOWNLOAD_SURFACE_PRESETS.some((entry) => entry.id === preset)
    ? (preset as DownloadSurfaceKind)
    : "generic";
}

/** `true` when a surface can carry an installer for the platform. */
export function downloadSurfaceSupportsPlatform(
  surface: DownloadSurfaceKind,
  platform: DownloadPlatform,
): boolean {
  const preset = DOWNLOAD_SURFACE_PRESETS.find((entry) => entry.id === surface);
  return preset ? preset.platforms.includes(platform) : true;
}
