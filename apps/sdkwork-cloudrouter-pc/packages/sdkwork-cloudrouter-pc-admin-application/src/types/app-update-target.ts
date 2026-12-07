/**
 * Application update & distribution vocabulary.
 *
 * Deploy owns the update target ledger: one target per
 * `(application, platform, architecture)`, carrying the installer facts, the
 * channel policy, the rollout state, and an append-only release history. This
 * module is the App Center's normalized view of that contract
 * (`updateTargets.*`). It exists so the console never reads raw wire fields:
 * vocabularies are closed, an unknown backend value still renders, and the
 * editor drafts keep numbers as strings while the operator is typing.
 *
 * Authority: `sdkwork-deployments/docs/domains/APP_UPDATE_STANDARD.md` and
 * `crates/sdkwork-deploy-contract/src/update_targets.rs`.
 */

/** Closed platform vocabulary. `generic` carries mini programs and remote config. */
export const APP_UPDATE_PLATFORMS = [
  "windows",
  "macos",
  "linux",
  "android",
  "ios",
  "harmonyos",
  "docker",
  "helm",
  "generic",
] as const;

export type AppUpdatePlatform = (typeof APP_UPDATE_PLATFORMS)[number];

/** Closed architecture vocabulary; `universal` covers a fat/universal binary. */
export const APP_UPDATE_ARCHITECTURES = ["x64", "arm64", "x86", "universal"] as const;

export type AppUpdateArchitecture = (typeof APP_UPDATE_ARCHITECTURES)[number];

/** Release channels, ordered `internal < nightly < beta < stable < ltc`. */
export const APP_UPDATE_CHANNELS = ["internal", "nightly", "beta", "stable", "ltc"] as const;

export type AppUpdateChannel = (typeof APP_UPDATE_CHANNELS)[number];

/** How the device obtains the update. */
export const APP_UPDATE_DELIVERY_KINDS = [
  "installer",
  "store",
  "in_app",
  "container_image",
  "remote_config",
  "unclassified",
] as const;

export type AppUpdateDeliveryKind = (typeof APP_UPDATE_DELIVERY_KINDS)[number];

/** Vendor protocol Deploy emits for one target. */
export const APP_UPDATE_STANDARDS = [
  "electron-updater",
  "nsis",
  "msi",
  "sparkle",
  "appimage-update",
  "deb-apt",
  "rpm-yum",
  "flatpak",
  "oci-registry",
  "helm-repository",
  "play-store",
  "apk-direct",
  "huawei-appgallery",
  "app-store",
  "testflight",
  "appgallery",
  "hap-direct",
  "generic-in-app",
] as const;

export type AppUpdateStandard = (typeof APP_UPDATE_STANDARDS)[number];

/** Who emits the manifest: Deploy, an external URL, the store, or nobody. */
export const APP_UPDATE_PROVIDERS = ["deployments", "external", "store", "none"] as const;

export type AppUpdateProvider = (typeof APP_UPDATE_PROVIDERS)[number];

/** Rollout state: `paused` stops new offers, `halted` also stops adoption. */
export const APP_UPDATE_ROLLOUT_STATES = ["active", "paused", "halted"] as const;

export type AppUpdateRolloutState = (typeof APP_UPDATE_ROLLOUT_STATES)[number];

/** Release ledger status. */
export const APP_UPDATE_RELEASE_STATUSES = ["published", "superseded", "rolled_back"] as const;

export type AppUpdateReleaseStatus = (typeof APP_UPDATE_RELEASE_STATUSES)[number];

/** Product surface family the console groups platforms into. */
export const APP_UPDATE_SURFACES = ["desktop", "mobile", "container", "generic"] as const;

export type AppUpdateSurface = (typeof APP_UPDATE_SURFACES)[number];

/** Platforms whose update coverage must not silently disappear. */
export const APP_UPDATE_MANDATORY_PLATFORMS: readonly AppUpdatePlatform[] = [
  "windows",
  "macos",
  "android",
  "ios",
  "harmonyos",
];

/** One closed issue code shared by the service, the dialogs, and the tests. */
export type AppUpdateIssueCode =
  | "target-label-too-long"
  | "target-coming-soon-note-too-long"
  | "target-delivery-invalid"
  | "target-standard-incompatible"
  | "target-provider-invalid"
  | "target-manifest-required"
  | "target-manifest-invalid"
  | "target-channel-invalid"
  | "target-allowed-channels-required"
  | "target-channel-not-allowed"
  | "target-version-invalid"
  | "target-version-code-invalid"
  | "target-download-invalid"
  | "target-store-url-required"
  | "target-store-url-invalid"
  | "target-hash-invalid"
  | "target-size-invalid"
  | "target-interval-invalid"
  | "target-rollout-invalid"
  | "target-notes-url-invalid"
  | "release-version-required"
  | "release-version-invalid"
  | "release-version-code-invalid"
  | "release-channel-invalid"
  | "release-notes-too-long"
  | "release-download-required"
  | "release-download-invalid"
  | "release-manifest-invalid"
  | "release-hash-invalid"
  | "release-size-invalid"
  | "release-rollout-invalid"
  | "release-floor-invalid"
  | "rollout-state-invalid";

/** One validation issue attributed to a draft field. */
export interface AppUpdateIssue {
  code: AppUpdateIssueCode;
  field: string;
}

/** One update target as the console reads it. */
export interface AppUpdateTargetRecord {
  id: string;
  appId: string;
  platform: AppUpdatePlatform;
  architecture: AppUpdateArchitecture;
  label: string;
  /** `false` records that the application does not ship this platform. */
  supported: boolean;
  enabled: boolean;
  /**
   * `true` announces the platform without offering a package.
   *
   * A coming-soon target is always disabled and provider-less, so clients show
   * `comingSoonNote` instead of a download action. Publishing is refused until
   * the flag is cleared.
   */
  comingSoon: boolean;
  /** Operator-authored public note beside the coming-soon platform. */
  comingSoonNote?: string;
  deliveryKind: AppUpdateDeliveryKind;
  updateStandard: AppUpdateStandard;
  provider: AppUpdateProvider;
  manifestUrl?: string;
  channel: AppUpdateChannel;
  allowedChannels: AppUpdateChannel[];
  currentVersion?: string;
  versionCode?: string;
  downloadUrl?: string;
  storeUrl?: string;
  minOsVersion?: string;
  sha256?: string;
  sha512?: string;
  sizeBytes?: string;
  minimumSupportedVersion?: string;
  forceUpdate: boolean;
  allowPrerelease: boolean;
  allowDowngrade: boolean;
  requireSignature: boolean;
  checkIntervalMinutes: number;
  rolloutPercentage: number;
  rolloutState: AppUpdateRolloutState;
  releaseNotesUrl?: string;
  publishedAt?: string;
  updatedAt: string;
  version: string;
}

/** One published version of a target. */
export interface AppUpdateReleaseRecord {
  id: string;
  version: string;
  versionCode?: string;
  channel: AppUpdateChannel;
  releaseNotes?: string;
  releaseNotesUrl?: string;
  downloadUrl?: string;
  manifestUrl?: string;
  sha256?: string;
  sha512?: string;
  sizeBytes?: string;
  rolloutPercentage: number;
  minimumSupportedVersion?: string;
  mandatory: boolean;
  status: AppUpdateReleaseStatus;
  publishedAt: string;
  publishedBy?: string;
}

/** Page window the ledger returns. */
export interface AppUpdatePageInfo {
  page: number;
  pageSize: number;
  totalItems?: number;
  hasMore: boolean;
}

/** One page of update targets. */
export interface AppUpdateTargetPage {
  items: readonly AppUpdateTargetRecord[];
  pageInfo: AppUpdatePageInfo;
}

/** One page of a target's release ledger. */
export interface AppUpdateReleasePage {
  items: readonly AppUpdateReleaseRecord[];
  pageInfo: AppUpdatePageInfo;
}

/** One platform's rollup inside the app summary. */
export interface AppUpdatePlatformSummary {
  platform: AppUpdatePlatform;
  targetCount: number;
  publishedCount: number;
  currentVersion?: string;
  rolloutState: AppUpdateRolloutState;
  rolloutPercentage: number;
  supported: boolean;
}

/** The application-level update coverage rollup. */
export interface AppUpdateAppSummary {
  appId: string;
  /** Server-reported coverage counts; absent when the backend omitted them. */
  targetCount?: number;
  publishedCount?: number;
  /** Mandatory platforms with no supported target. */
  missingPlatforms: readonly AppUpdatePlatform[];
  platforms: readonly AppUpdatePlatformSummary[];
}

/** Target create/edit draft; numbers stay strings while the operator types. */
export interface AppUpdateTargetDraft {
  label: string;
  supported: boolean;
  enabled: boolean;
  comingSoon: boolean;
  comingSoonNote: string;
  deliveryKind: AppUpdateDeliveryKind;
  updateStandard: AppUpdateStandard | "";
  provider: AppUpdateProvider;
  manifestUrl: string;
  channel: AppUpdateChannel;
  allowedChannels: AppUpdateChannel[];
  currentVersion: string;
  versionCode: string;
  downloadUrl: string;
  storeUrl: string;
  minOsVersion: string;
  sha256: string;
  sha512: string;
  sizeBytes: string;
  minimumSupportedVersion: string;
  forceUpdate: boolean;
  allowPrerelease: boolean;
  allowDowngrade: boolean;
  requireSignature: boolean;
  checkIntervalMinutes: string;
  rolloutPercentage: string;
  releaseNotesUrl: string;
}

/** Release publication draft. */
export interface AppUpdatePublishDraft {
  version: string;
  versionCode: string;
  channel: AppUpdateChannel;
  releaseNotes: string;
  releaseNotesUrl: string;
  downloadUrl: string;
  manifestUrl: string;
  sha256: string;
  sha512: string;
  sizeBytes: string;
  rolloutPercentage: string;
  minimumSupportedVersion: string;
  mandatory: boolean;
}

/** Rollout control draft. */
export interface AppUpdateRolloutDraft {
  rolloutPercentage: string;
  state: AppUpdateRolloutState;
}

/** One architecture option of a platform, with the console's default. */
export interface AppUpdatePlatformDefinition {
  id: AppUpdatePlatform;
  architectures: readonly AppUpdateArchitecture[];
  defaultArchitecture: AppUpdateArchitecture;
  /** Delivery kinds the platform can carry; empty pairings are unpublishable. */
  deliveryKinds: readonly AppUpdateDeliveryKind[];
}

/** One grouped surface family rendered as a matrix section. */
export interface AppUpdateSurfaceDefinition {
  id: AppUpdateSurface;
  platforms: readonly AppUpdatePlatform[];
}

const SURFACE_PLATFORMS: Record<AppUpdateSurface, readonly AppUpdatePlatform[]> = {
  container: ["docker", "helm"],
  desktop: ["windows", "macos", "linux"],
  generic: ["generic"],
  mobile: ["android", "ios", "harmonyos"],
};

const SURFACE_OF_PLATFORM: Record<AppUpdatePlatform, AppUpdateSurface> = {
  android: "mobile",
  docker: "container",
  generic: "generic",
  harmonyos: "mobile",
  helm: "container",
  ios: "mobile",
  linux: "desktop",
  macos: "desktop",
  windows: "desktop",
};

const PLATFORM_ARCHITECTURES: Record<AppUpdatePlatform, readonly AppUpdateArchitecture[]> = {
  android: ["arm64", "x64", "x86", "universal"],
  docker: ["x64", "arm64", "universal"],
  generic: ["x64", "arm64", "universal"],
  harmonyos: ["arm64", "universal"],
  helm: ["x64", "arm64", "universal"],
  ios: ["arm64", "universal"],
  linux: ["x64", "arm64", "universal"],
  macos: ["x64", "arm64", "universal"],
  windows: ["x64", "arm64", "x86", "universal"],
};

const PLATFORM_DEFAULT_ARCHITECTURE: Record<AppUpdatePlatform, AppUpdateArchitecture> = {
  android: "arm64",
  docker: "universal",
  generic: "universal",
  harmonyos: "universal",
  helm: "universal",
  ios: "universal",
  linux: "x64",
  macos: "universal",
  windows: "x64",
};

/** The delivery standard table; an empty result means "not publishable". */
const STANDARDS_BY_PAIR: readonly (readonly [
  readonly AppUpdatePlatform[],
  readonly AppUpdateDeliveryKind[],
  readonly AppUpdateStandard[],
])[] = [
  [["windows"], ["installer", "in_app"], ["electron-updater", "nsis", "msi"]],
  [["macos"], ["installer", "in_app"], ["electron-updater", "sparkle"]],
  [
    ["linux"],
    ["installer", "in_app"],
    ["electron-updater", "appimage-update", "deb-apt", "rpm-yum", "flatpak"],
  ],
  [["android"], ["store"], ["play-store", "huawei-appgallery"]],
  [["android"], ["in_app"], ["apk-direct"]],
  [["ios"], ["store"], ["app-store", "testflight"]],
  [["harmonyos"], ["store"], ["appgallery"]],
  [["harmonyos"], ["in_app"], ["hap-direct"]],
  [["docker"], ["container_image"], ["oci-registry"]],
  [["helm"], ["container_image"], ["helm-repository"]],
  [["generic"], ["in_app", "remote_config"], ["generic-in-app", "oci-registry"]],
];

export const APP_UPDATE_PLATFORM_DEFINITIONS: readonly AppUpdatePlatformDefinition[] =
  APP_UPDATE_PLATFORMS.map((id) => ({
    architectures: PLATFORM_ARCHITECTURES[id],
    // `unclassified` is recorded before a delivery route exists; it is offered
    // so an operator can park facts about a platform that is still unsupported.
    deliveryKinds: APP_UPDATE_DELIVERY_KINDS.filter(
      (kind) => kind === "unclassified" || appUpdateStandardsFor(id, kind).length > 0,
    ),
    defaultArchitecture: PLATFORM_DEFAULT_ARCHITECTURE[id],
    id,
  }));

export const APP_UPDATE_SURFACE_DEFINITIONS: readonly AppUpdateSurfaceDefinition[] =
  APP_UPDATE_SURFACES.map((id) => ({ id, platforms: SURFACE_PLATFORMS[id] }));

/** The vendor protocols Deploy accepts for one `(platform, delivery kind)` pair. */
export function appUpdateStandardsFor(
  platform: AppUpdatePlatform,
  deliveryKind: AppUpdateDeliveryKind,
): readonly AppUpdateStandard[] {
  for (const [platforms, kinds, standards] of STANDARDS_BY_PAIR) {
    if (platforms.includes(platform) && kinds.includes(deliveryKind)) {
      return standards;
    }
  }
  return [];
}

/** The delivery kind a platform defaults to when the operator does not choose. */
export function appUpdateDefaultDeliveryKind(
  platform: AppUpdatePlatform,
): AppUpdateDeliveryKind {
  switch (platform) {
    case "windows":
    case "macos":
    case "linux":
      return "installer";
    case "android":
    case "ios":
    case "harmonyos":
      return "store";
    case "docker":
    case "helm":
      return "container_image";
    default:
      return "in_app";
  }
}

/** Surface family of one platform. */
export function resolveAppUpdateSurface(platform: AppUpdatePlatform): AppUpdateSurface {
  return SURFACE_OF_PLATFORM[platform];
}

/** Architectures the console offers for one platform. */
export function appUpdateArchitecturesFor(
  platform: AppUpdatePlatform,
): readonly AppUpdateArchitecture[] {
  return PLATFORM_ARCHITECTURES[platform];
}

/** Default architecture for one platform. */
export function appUpdateDefaultArchitecture(
  platform: AppUpdatePlatform,
): AppUpdateArchitecture {
  return PLATFORM_DEFAULT_ARCHITECTURE[platform];
}

/** Delivery kinds the console offers for one platform. */
export function appUpdateDeliveryKindsFor(
  platform: AppUpdatePlatform,
): readonly AppUpdateDeliveryKind[] {
  return (
    APP_UPDATE_PLATFORM_DEFINITIONS.find((definition) => definition.id === platform)
      ?.deliveryKinds ?? ["unclassified"]
  );
}

/** `true` when the platform may never lose its last supported target. */
export function isAppUpdateMandatoryPlatform(platform: AppUpdatePlatform): boolean {
  return APP_UPDATE_MANDATORY_PLATFORMS.includes(platform);
}

/** `true` when the combination is publishable at all. */
export function isAppUpdateStandardCompatible(
  platform: AppUpdatePlatform,
  deliveryKind: AppUpdateDeliveryKind,
  updateStandard: string | undefined,
): boolean {
  if (!updateStandard) {
    return false;
  }
  return appUpdateStandardsFor(platform, deliveryKind)
    .some((standard) => standard === updateStandard);
}

/** Stable key of one target. */
export function appUpdateTargetKey(
  platform: AppUpdatePlatform,
  architecture: AppUpdateArchitecture,
): string {
  return `${platform}/${architecture}`;
}

/** `true` when a target still needs an operator decision (no published release). */
export function isAppUpdateTargetUnpublished(target: AppUpdateTargetRecord): boolean {
  return !target.publishedAt;
}

/** `true` when the platform can actually deliver a package today. */
export function isAppUpdateTargetAvailable(target: AppUpdateTargetRecord): boolean {
  return target.supported && target.enabled && !target.comingSoon;
}
