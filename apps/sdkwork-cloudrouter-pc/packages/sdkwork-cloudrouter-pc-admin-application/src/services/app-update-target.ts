import { getSdkworkDeploymentsBackendSdkClient } from "@sdkwork/cloudroutes-pc-commons/runtime";

import type {
  AppUpdateAppSummary,
  AppUpdateArchitecture,
  AppUpdateChannel,
  AppUpdateDeliveryKind,
  AppUpdateIssue,
  AppUpdateIssueCode,
  AppUpdatePlatform,
  AppUpdatePlatformSummary,
  AppUpdateProvider,
  AppUpdatePublishDraft,
  AppUpdateReleasePage,
  AppUpdateReleaseRecord,
  AppUpdateReleaseStatus,
  AppUpdateRolloutDraft,
  AppUpdateRolloutState,
  AppUpdateStandard,
  AppUpdateTargetDraft,
  AppUpdateTargetPage,
  AppUpdateTargetRecord,
} from "../types/app-update-target";
import {
  APP_UPDATE_ARCHITECTURES,
  APP_UPDATE_CHANNELS,
  APP_UPDATE_DELIVERY_KINDS,
  APP_UPDATE_MANDATORY_PLATFORMS,
  APP_UPDATE_PLATFORMS,
  APP_UPDATE_PROVIDERS,
  APP_UPDATE_RELEASE_STATUSES,
  APP_UPDATE_ROLLOUT_STATES,
  APP_UPDATE_STANDARDS,
  appUpdateArchitecturesFor,
  appUpdateDefaultDeliveryKind,
  appUpdateStandardsFor,
} from "../types/app-update-target";

/**
 * Application update & distribution service.
 *
 * Deploy owns the update target ledger (`updateTargets.*` under
 * `/backend/v3/api/apps/{appId}`). This module is the only place in the App
 * Center that knows that: it maps the wire into the console's typed records,
 * turns drafts into request bodies, keeps validation pure so a dialog and a
 * test agree, and normalizes failures.
 *
 * The release ledger is append-only, so the console never derives a version
 * history locally: it reads `releases.list` and offers publish/rollback.
 */

const TARGET_PAGE_SIZE = 100;
const RELEASE_PAGE_SIZE = 20;
const VERSION_PATTERN = /^[0-9]+(?:\.[0-9]+){1,3}(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/u;
const SHA256_PATTERN = /^[0-9a-fA-F]{64}$/u;
const SHA512_PATTERN = /^[0-9a-fA-F]{128}$/u;
const PLATFORM_PATTERN = /^[a-z][a-z0-9-]*$/u;

/** A normalized, typed failure the page can explain. */
export type AppUpdateErrorKind =
  | "unauthorized"
  | "forbidden"
  | "not-found"
  | "conflict"
  | "validation"
  | "unavailable"
  | "unknown";

export class AppUpdateServiceError extends Error {
  readonly kind: AppUpdateErrorKind;
  readonly status?: number;

  constructor(kind: AppUpdateErrorKind, message: string, status?: number) {
    super(message);
    this.name = "AppUpdateServiceError";
    this.kind = kind;
    if (status !== undefined) {
      this.status = status;
    }
  }
}

/** Transport seam; production passes the generated Deploy backend client. */
export interface AppUpdateTransport {
  targets: {
    list(
      appId: string,
      params?: { platform?: AppUpdatePlatform; page?: number; pageSize?: number },
    ): Promise<unknown>;
    retrieve(
      appId: string,
      platform: AppUpdatePlatform,
      architecture: AppUpdateArchitecture,
    ): Promise<unknown>;
    update(
      appId: string,
      platform: AppUpdatePlatform,
      architecture: AppUpdateArchitecture,
      body: object,
      params: { idempotencyKey: string },
    ): Promise<unknown>;
    delete(
      appId: string,
      platform: AppUpdatePlatform,
      architecture: AppUpdateArchitecture,
    ): Promise<void>;
    releases: {
      list(
        appId: string,
        platform: AppUpdatePlatform,
        architecture: AppUpdateArchitecture,
        params?: { page?: number; pageSize?: number },
      ): Promise<unknown>;
      publish(
        appId: string,
        platform: AppUpdatePlatform,
        architecture: AppUpdateArchitecture,
        body: object,
        params: { idempotencyKey: string },
      ): Promise<unknown>;
      rollback(
        appId: string,
        platform: AppUpdatePlatform,
        architecture: AppUpdateArchitecture,
        version: string,
        body: object,
        params: { idempotencyKey: string },
      ): Promise<unknown>;
    };
  };
  rollout: {
    publish(
      appId: string,
      platform: AppUpdatePlatform,
      architecture: AppUpdateArchitecture,
      body: object,
      params: { idempotencyKey: string },
    ): Promise<unknown>;
  };
  summary: {
    retrieve(appId: string): Promise<unknown>;
  };
}

/** Every operation the update workbench renders. */
export interface AppUpdateService {
  listTargets(
    appId: string,
    options?: { platform?: AppUpdatePlatform; page?: number },
  ): Promise<AppUpdateTargetPage>;
  retrieveTarget(
    appId: string,
    platform: AppUpdatePlatform,
    architecture: AppUpdateArchitecture,
  ): Promise<AppUpdateTargetRecord>;
  saveTarget(
    appId: string,
    platform: AppUpdatePlatform,
    architecture: AppUpdateArchitecture,
    draft: AppUpdateTargetDraft,
  ): Promise<AppUpdateTargetRecord>;
  deleteTarget(
    appId: string,
    platform: AppUpdatePlatform,
    architecture: AppUpdateArchitecture,
  ): Promise<void>;
  listReleases(
    appId: string,
    platform: AppUpdatePlatform,
    architecture: AppUpdateArchitecture,
    page?: number,
  ): Promise<AppUpdateReleasePage>;
  publishRelease(
    appId: string,
    platform: AppUpdatePlatform,
    architecture: AppUpdateArchitecture,
    draft: AppUpdatePublishDraft,
  ): Promise<AppUpdateReleaseRecord>;
  rollbackRelease(
    appId: string,
    platform: AppUpdatePlatform,
    architecture: AppUpdateArchitecture,
    version: string,
    releaseNotes: string,
  ): Promise<AppUpdateReleaseRecord>;
  updateRollout(
    appId: string,
    platform: AppUpdatePlatform,
    architecture: AppUpdateArchitecture,
    draft: AppUpdateRolloutDraft,
  ): Promise<AppUpdateTargetRecord>;
  retrieveSummary(appId: string): Promise<AppUpdateAppSummary>;
}

/** Build the workbench service on top of one transport. */
export function createAppUpdateService(transport: AppUpdateTransport): AppUpdateService {
  return {
    async listTargets(appId, options = {}) {
      const page = Math.max(1, options.page ?? 1);
      const payload = await call("listTargets", () =>
        transport.targets.list(appId, {
          ...(options.platform ? { platform: options.platform } : {}),
          page,
          pageSize: TARGET_PAGE_SIZE,
        }));
      return mapTargetPage(payload, page, TARGET_PAGE_SIZE);
    },

    async retrieveTarget(appId, platform, architecture) {
      const payload = await call("retrieveTarget", () =>
        transport.targets.retrieve(appId, platform, architecture));
      return requireTarget(payload, platform, architecture);
    },

    async saveTarget(appId, platform, architecture, draft) {
      const payload = await call("saveTarget", () =>
        transport.targets.update(
          appId,
          platform,
          architecture,
          buildTargetBody(draft),
          idempotencyParams(),
        ));
      return requireTarget(payload, platform, architecture);
    },

    async deleteTarget(appId, platform, architecture) {
      await call("deleteTarget", () =>
        transport.targets.delete(appId, platform, architecture));
    },

    async listReleases(appId, platform, architecture, page = 1) {
      const resolvedPage = Math.max(1, page);
      const payload = await call("listReleases", () =>
        transport.targets.releases.list(appId, platform, architecture, {
          page: resolvedPage,
          pageSize: RELEASE_PAGE_SIZE,
        }));
      return mapReleasePage(payload, resolvedPage, RELEASE_PAGE_SIZE);
    },

    async publishRelease(appId, platform, architecture, draft) {
      const payload = await call("publishRelease", () =>
        transport.targets.releases.publish(
          appId,
          platform,
          architecture,
          buildPublishBody(draft),
          idempotencyParams(),
        ));
      const release = mapRelease(payload);
      if (!release) {
        throw new AppUpdateServiceError("unknown", "update release response is missing");
      }
      return release;
    },

    async rollbackRelease(appId, platform, architecture, version, releaseNotes) {
      const payload = await call("rollbackRelease", () =>
        transport.targets.releases.rollback(
          appId,
          platform,
          architecture,
          version,
          releaseNotes.trim() ? { releaseNotes: releaseNotes.trim() } : {},
          idempotencyParams(),
        ));
      const release = mapRelease(payload);
      if (!release) {
        throw new AppUpdateServiceError("unknown", "update release response is missing");
      }
      return release;
    },

    async updateRollout(appId, platform, architecture, draft) {
      const payload = await call("updateRollout", () =>
        transport.rollout.publish(
          appId,
          platform,
          architecture,
          buildRolloutBody(draft),
          idempotencyParams(),
        ));
      return requireTarget(payload, platform, architecture);
    },

    async retrieveSummary(appId) {
      const payload = await call("retrieveSummary", () => transport.summary.retrieve(appId));
      return mapSummary(payload, appId);
    },
  };
}

let defaultService: AppUpdateService | null = null;

/**
 * Shared workbench service backed by the portal's generated Deploy **backend**
 * client.
 *
 * The admin console is an operator surface: it uses `/backend/v3/api/...` for
 * Deploy management exactly like every other admin module. The backend route
 * enforces Deploy permissions (`deploy.apps.read|write`, …), so a missing
 * permission in the IAM catalog is a backend authorization gap — never a
 * reason to fall back to the tenant app plane.
 */
export function getAppUpdateService(): AppUpdateService {
  if (!defaultService) {
    const backend = getSdkworkDeploymentsBackendSdkClient();
    // The generated API objects are passed whole, never destructured: their
    // methods use `this.client`, so an unbound reference would fail at runtime.
    defaultService = createAppUpdateService({
      rollout: backend.updateTargets.apps.updateTargetsRollout,
      summary: backend.updateTargets.apps.updateTargetsSummary,
      targets: backend.updateTargets.apps.updateTarget,
    });
  }
  return defaultService;
}

/** Test/extension seam: drop the cached default service. */
export function resetAppUpdateService(): void {
  defaultService = null;
}

/* ------------------------------- validation ------------------------------- */

/** Pure validation of the manual update configuration dialog. */
export function validateTargetDraft(
  draft: AppUpdateTargetDraft,
  platform: AppUpdatePlatform,
): AppUpdateIssue[] {
  const issues: AppUpdateIssue[] = [];
  if (draft.label.trim().length > 120) {
    issues.push(issue("target-label-too-long", "label"));
  }
  if (draft.comingSoonNote.trim().length > 160) {
    issues.push(issue("target-coming-soon-note-too-long", "comingSoonNote"));
  }
  if (!APP_UPDATE_DELIVERY_KINDS.includes(draft.deliveryKind)) {
    issues.push(issue("target-delivery-invalid", "deliveryKind"));
  }
  // `unclassified` is a parking state, so it carries no protocol requirement.
  const requiresStandard = draft.deliveryKind !== "unclassified";
  const standardCompatible = draft.updateStandard !== ""
    && appUpdateStandardsFor(platform, draft.deliveryKind)
      .some((standard) => standard === draft.updateStandard);
  if (requiresStandard && !standardCompatible) {
    issues.push(issue("target-standard-incompatible", "updateStandard"));
  }
  if (!APP_UPDATE_PROVIDERS.includes(draft.provider)) {
    issues.push(issue("target-provider-invalid", "provider"));
  }
  if (!APP_UPDATE_CHANNELS.includes(draft.channel)) {
    issues.push(issue("target-channel-invalid", "channel"));
  }
  if (draft.allowedChannels.length === 0) {
    issues.push(issue("target-allowed-channels-required", "allowedChannels"));
  } else if (!draft.allowedChannels.includes(draft.channel)) {
    issues.push(issue("target-channel-not-allowed", "allowedChannels"));
  }
  if (draft.provider === "external" && !draft.comingSoon) {
    if (!draft.manifestUrl.trim()) {
      issues.push(issue("target-manifest-required", "manifestUrl"));
    } else if (!isSafeUpdateHref(draft.manifestUrl)) {
      issues.push(issue("target-manifest-invalid", "manifestUrl"));
    }
  }
  if (draft.currentVersion.trim() !== "" && !VERSION_PATTERN.test(draft.currentVersion.trim())) {
    issues.push(issue("target-version-invalid", "currentVersion"));
  }
  if (
    draft.versionCode.trim() !== ""
    && !/^[0-9]+$/u.test(draft.versionCode.trim())
  ) {
    issues.push(issue("target-version-code-invalid", "versionCode"));
  }
  if (draft.downloadUrl.trim() !== "" && !isSafeUpdateHref(draft.downloadUrl)) {
    issues.push(issue("target-download-invalid", "downloadUrl"));
  }
  if (draft.deliveryKind === "store" && !draft.comingSoon) {
    if (!draft.storeUrl.trim()) {
      issues.push(issue("target-store-url-required", "storeUrl"));
    } else if (!isSafeUpdateHref(draft.storeUrl)) {
      issues.push(issue("target-store-url-invalid", "storeUrl"));
    }
  } else if (draft.storeUrl.trim() !== "" && !isSafeUpdateHref(draft.storeUrl)) {
    issues.push(issue("target-store-url-invalid", "storeUrl"));
  }
  if (
    draft.sha256.trim() !== ""
    && !SHA256_PATTERN.test(draft.sha256.trim())
  ) {
    issues.push(issue("target-hash-invalid", "sha256"));
  }
  if (
    draft.sha512.trim() !== ""
    && !SHA512_PATTERN.test(draft.sha512.trim())
  ) {
    issues.push(issue("target-hash-invalid", "sha512"));
  }
  if (draft.sizeBytes.trim() !== "" && !/^[0-9]+$/u.test(draft.sizeBytes.trim())) {
    issues.push(issue("target-size-invalid", "sizeBytes"));
  }
  if (!isIntegerInRange(draft.checkIntervalMinutes, 15, 1440)) {
    issues.push(issue("target-interval-invalid", "checkIntervalMinutes"));
  }
  if (!isIntegerInRange(draft.rolloutPercentage, 0, 100)) {
    issues.push(issue("target-rollout-invalid", "rolloutPercentage"));
  }
  if (
    draft.minimumSupportedVersion.trim() !== ""
    && !VERSION_PATTERN.test(draft.minimumSupportedVersion.trim())
  ) {
    issues.push(issue("target-version-invalid", "minimumSupportedVersion"));
  }
  if (
    draft.releaseNotesUrl.trim() !== ""
    && !isSafeUpdateHref(draft.releaseNotesUrl)
  ) {
    issues.push(issue("target-notes-url-invalid", "releaseNotesUrl"));
  }
  return issues;
}

/** Pure validation of the publish-release dialog. */
export function validatePublishDraft(
  draft: AppUpdatePublishDraft,
  context: { deliveryKind: AppUpdateDeliveryKind; allowedChannels: readonly AppUpdateChannel[] },
): AppUpdateIssue[] {
  const issues: AppUpdateIssue[] = [];
  if (!draft.version.trim()) {
    issues.push(issue("release-version-required", "version"));
  } else if (!VERSION_PATTERN.test(draft.version.trim())) {
    issues.push(issue("release-version-invalid", "version"));
  }
  if (draft.versionCode.trim() !== "" && !/^[0-9]+$/u.test(draft.versionCode.trim())) {
    issues.push(issue("release-version-code-invalid", "versionCode"));
  }
  if (!APP_UPDATE_CHANNELS.includes(draft.channel)) {
    issues.push(issue("release-channel-invalid", "channel"));
  } else if (
    context.allowedChannels.length > 0
    && !context.allowedChannels.includes(draft.channel)
  ) {
    issues.push(issue("release-channel-invalid", "channel"));
  }
  if (draft.releaseNotes.trim().length > 4000) {
    issues.push(issue("release-notes-too-long", "releaseNotes"));
  }
  if (context.deliveryKind === "installer" || context.deliveryKind === "in_app") {
    if (!draft.downloadUrl.trim()) {
      issues.push(issue("release-download-required", "downloadUrl"));
    } else if (!isSafeUpdateHref(draft.downloadUrl)) {
      issues.push(issue("release-download-invalid", "downloadUrl"));
    }
  } else if (draft.downloadUrl.trim() !== "" && !isSafeUpdateHref(draft.downloadUrl)) {
    issues.push(issue("release-download-invalid", "downloadUrl"));
  }
  if (draft.manifestUrl.trim() !== "" && !isSafeUpdateHref(draft.manifestUrl)) {
    issues.push(issue("release-manifest-invalid", "manifestUrl"));
  }
  if (draft.sha256.trim() !== "" && !SHA256_PATTERN.test(draft.sha256.trim())) {
    issues.push(issue("release-hash-invalid", "sha256"));
  }
  if (draft.sha512.trim() !== "" && !SHA512_PATTERN.test(draft.sha512.trim())) {
    issues.push(issue("release-hash-invalid", "sha512"));
  }
  if (draft.sizeBytes.trim() !== "" && !/^[0-9]+$/u.test(draft.sizeBytes.trim())) {
    issues.push(issue("release-size-invalid", "sizeBytes"));
  }
  if (!isIntegerInRange(draft.rolloutPercentage, 0, 100)) {
    issues.push(issue("release-rollout-invalid", "rolloutPercentage"));
  }
  if (
    draft.minimumSupportedVersion.trim() !== ""
    && !VERSION_PATTERN.test(draft.minimumSupportedVersion.trim())
  ) {
    issues.push(issue("release-floor-invalid", "minimumSupportedVersion"));
  }
  return issues;
}

/** Pure validation of the rollout control dialog. */
export function validateRolloutDraft(draft: AppUpdateRolloutDraft): AppUpdateIssue[] {
  const issues: AppUpdateIssue[] = [];
  if (!isIntegerInRange(draft.rolloutPercentage, 0, 100)) {
    issues.push(issue("target-rollout-invalid", "rolloutPercentage"));
  }
  if (!APP_UPDATE_ROLLOUT_STATES.includes(draft.state)) {
    issues.push(issue("rollout-state-invalid", "state"));
  }
  return issues;
}

/** `true` when the value is a usable public URL or same-origin path. */
export function isSafeUpdateHref(value: string): boolean {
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

/** Normalize a pasted URL: a bare host gets `https`, anything else stays as-is. */
export function normalizeUpdateHref(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith("/") || /^[a-z][a-z0-9+.-]*:/iu.test(trimmed)) {
    return trimmed;
  }
  return /^[^\s/]+\.[^\s/]+/u.test(trimmed) ? `https://${trimmed}` : trimmed;
}

/* --------------------------------- drafts --------------------------------- */

/** Empty target draft for one platform, seeded with the platform's defaults. */
export function emptyTargetDraft(platform: AppUpdatePlatform): AppUpdateTargetDraft {
  const deliveryKind = appUpdateDefaultDeliveryKind(platform);
  const standards = appUpdateStandardsFor(platform, deliveryKind);
  return {
    allowDowngrade: false,
    allowPrerelease: false,
    allowedChannels: ["stable"],
    channel: "stable",
    checkIntervalMinutes: "240",
    currentVersion: "",
    comingSoon: false,
    comingSoonNote: "",
    deliveryKind,
    downloadUrl: "",
    enabled: true,
    forceUpdate: false,
    label: "",
    manifestUrl: "",
    minimumSupportedVersion: "",
    minOsVersion: "",
    provider: deliveryKind === "store" ? "store" : "deployments",
    releaseNotesUrl: "",
    requireSignature: true,
    rolloutPercentage: "100",
    sha256: "",
    sha512: "",
    sizeBytes: "",
    storeUrl: "",
    supported: true,
    updateStandard: standards[0] ?? "",
    versionCode: "",
  };
}

/** Draft from a stored target. */
export function targetDraftFrom(target: AppUpdateTargetRecord): AppUpdateTargetDraft {
  return {
    allowDowngrade: target.allowDowngrade,
    allowPrerelease: target.allowPrerelease,
    allowedChannels: target.allowedChannels.length > 0
      ? [...target.allowedChannels]
      : [target.channel],
    channel: target.channel,
    checkIntervalMinutes: String(target.checkIntervalMinutes),
    currentVersion: target.currentVersion ?? "",
    comingSoon: target.comingSoon,
    comingSoonNote: target.comingSoonNote ?? "",
    deliveryKind: target.deliveryKind,
    downloadUrl: target.downloadUrl ?? "",
    enabled: target.enabled,
    forceUpdate: target.forceUpdate,
    label: target.label,
    manifestUrl: target.manifestUrl ?? "",
    minimumSupportedVersion: target.minimumSupportedVersion ?? "",
    minOsVersion: target.minOsVersion ?? "",
    provider: target.provider,
    releaseNotesUrl: target.releaseNotesUrl ?? "",
    requireSignature: target.requireSignature,
    rolloutPercentage: String(target.rolloutPercentage),
    sha256: target.sha256 ?? "",
    sha512: target.sha512 ?? "",
    sizeBytes: target.sizeBytes ?? "",
    storeUrl: target.storeUrl ?? "",
    supported: target.supported,
    updateStandard: target.updateStandard,
    versionCode: target.versionCode ?? "",
  };
}

/** Empty publication draft seeded from the target's current facts. */
export function emptyPublishDraft(target: AppUpdateTargetRecord): AppUpdatePublishDraft {
  return {
    channel: target.channel,
    downloadUrl: target.downloadUrl ?? "",
    mandatory: target.forceUpdate,
    manifestUrl: "",
    minimumSupportedVersion: target.minimumSupportedVersion ?? "",
    releaseNotes: "",
    releaseNotesUrl: target.releaseNotesUrl ?? "",
    rolloutPercentage: String(target.rolloutPercentage),
    sha256: target.sha256 ?? "",
    sha512: target.sha512 ?? "",
    sizeBytes: target.sizeBytes ?? "",
    version: "",
    versionCode: target.versionCode ?? "",
  };
}

/** Rollout draft from a stored target. */
export function rolloutDraftFrom(target: AppUpdateTargetRecord): AppUpdateRolloutDraft {
  return {
    rolloutPercentage: String(target.rolloutPercentage),
    state: target.rolloutState,
  };
}

/* --------------------------------- bodies --------------------------------- */

export function buildTargetBody(draft: AppUpdateTargetDraft): Record<string, unknown> {
  return {
    allowDowngrade: draft.allowDowngrade,
    allowPrerelease: draft.allowPrerelease,
    allowedChannels: [...draft.allowedChannels],
    channel: draft.channel,
    checkIntervalMinutes: toInteger(draft.checkIntervalMinutes, 240),
    comingSoon: draft.comingSoon,
    comingSoonNote: draft.comingSoonNote.trim(),
    currentVersion: draft.currentVersion.trim(),
    deliveryKind: draft.deliveryKind,
    downloadUrl: normalizeUpdateHref(draft.downloadUrl),
    // A coming-soon platform never delivers: keep the stored facts consistent
    // with the service, which applies the same coercion.
    enabled: draft.comingSoon ? false : draft.enabled,
    forceUpdate: draft.forceUpdate,
    label: draft.label.trim(),
    manifestUrl: normalizeUpdateHref(draft.manifestUrl),
    minimumSupportedVersion: draft.minimumSupportedVersion.trim(),
    minOsVersion: draft.minOsVersion.trim(),
    provider: draft.comingSoon ? "none" : draft.provider,
    releaseNotesUrl: normalizeUpdateHref(draft.releaseNotesUrl),
    requireSignature: draft.requireSignature,
    rolloutPercentage: toInteger(draft.rolloutPercentage, 100),
    sha256: draft.sha256.trim(),
    sha512: draft.sha512.trim(),
    ...(draft.sizeBytes.trim() === "" ? {} : { sizeBytes: draft.sizeBytes.trim() }),
    supported: draft.supported,
    updateStandard: draft.updateStandard,
    ...(draft.versionCode.trim() === "" ? {} : { versionCode: draft.versionCode.trim() }),
  };
}

export function buildPublishBody(draft: AppUpdatePublishDraft): Record<string, unknown> {
  return {
    channel: draft.channel,
    downloadUrl: normalizeUpdateHref(draft.downloadUrl),
    mandatory: draft.mandatory,
    manifestUrl: normalizeUpdateHref(draft.manifestUrl),
    minimumSupportedVersion: draft.minimumSupportedVersion.trim(),
    releaseNotes: draft.releaseNotes.trim(),
    releaseNotesUrl: normalizeUpdateHref(draft.releaseNotesUrl),
    rolloutPercentage: toInteger(draft.rolloutPercentage, 100),
    sha256: draft.sha256.trim(),
    sha512: draft.sha512.trim(),
    ...(draft.sizeBytes.trim() === "" ? {} : { sizeBytes: draft.sizeBytes.trim() }),
    version: draft.version.trim(),
    ...(draft.versionCode.trim() === "" ? {} : { versionCode: draft.versionCode.trim() }),
  };
}

export function buildRolloutBody(draft: AppUpdateRolloutDraft): Record<string, unknown> {
  return {
    rolloutPercentage: toInteger(draft.rolloutPercentage, 100),
    state: draft.state,
  };
}

/* --------------------------------- mapping -------------------------------- */

export function mapTargetPage(
  value: unknown,
  page: number,
  pageSize: number,
): AppUpdateTargetPage {
  const record = asRecord(value);
  const pageInfo = asRecord(record.pageInfo);
  const items = readItems(value).map(mapTarget).filter(isDefined);
  return {
    items,
    pageInfo: readPageInfo(pageInfo, page, pageSize, items.length),
  };
}

export function mapTarget(value: unknown): AppUpdateTargetRecord | undefined {
  const record = asRecord(value);
  const platform = normalizePlatform(readString(record, "platform"));
  const architecture = normalizeArchitecture(readString(record, "architecture"));
  if (!platform || !architecture) {
    return undefined;
  }
  const channel = normalizeChannel(readString(record, "channel"));
  const allowed = readItems(record.allowedChannels)
    .map((entry) => (typeof entry === "string" ? normalizeChannel(entry) : undefined))
    .filter(isDefined);
  return {
    ...(readString(record, "downloadUrl") ? { downloadUrl: readString(record, "downloadUrl") } : {}),
    allowedChannels: allowed.length > 0 ? allowed : [channel],
    allowDowngrade: readBoolean(record, "allowDowngrade") ?? false,
    allowPrerelease: readBoolean(record, "allowPrerelease") ?? false,
    appId: readString(record, "appId"),
    architecture,
    channel,
    checkIntervalMinutes: readNumber(record, "checkIntervalMinutes") ?? 240,
    ...(readString(record, "currentVersion")
      ? { currentVersion: readString(record, "currentVersion") }
      : {}),
    deliveryKind: normalizeDeliveryKind(readString(record, "deliveryKind")),
    enabled: readBoolean(record, "enabled") ?? true,
    comingSoon: readBoolean(record, "comingSoon") ?? false,
    ...(readString(record, "comingSoonNote")
      ? { comingSoonNote: readString(record, "comingSoonNote") }
      : {}),
    forceUpdate: readBoolean(record, "forceUpdate") ?? false,
    id: readString(record, "id") || `${platform}/${architecture}`,
    label: readString(record, "label"),
    ...(readString(record, "manifestUrl") ? { manifestUrl: readString(record, "manifestUrl") } : {}),
    ...(readString(record, "minimumSupportedVersion")
      ? { minimumSupportedVersion: readString(record, "minimumSupportedVersion") }
      : {}),
    ...(readString(record, "minOsVersion") ? { minOsVersion: readString(record, "minOsVersion") } : {}),
    platform,
    ...(readString(record, "publishedAt") ? { publishedAt: readString(record, "publishedAt") } : {}),
    provider: normalizeProvider(readString(record, "provider")),
    ...(readString(record, "releaseNotesUrl")
      ? { releaseNotesUrl: readString(record, "releaseNotesUrl") }
      : {}),
    requireSignature: readBoolean(record, "requireSignature") ?? true,
    rolloutPercentage: readNumber(record, "rolloutPercentage") ?? 100,
    rolloutState: normalizeRolloutState(readString(record, "rolloutState")),
    ...(readString(record, "sha256") ? { sha256: readString(record, "sha256") } : {}),
    ...(readString(record, "sha512") ? { sha512: readString(record, "sha512") } : {}),
    ...(readString(record, "sizeBytes") ? { sizeBytes: readString(record, "sizeBytes") } : {}),
    ...(readString(record, "storeUrl") ? { storeUrl: readString(record, "storeUrl") } : {}),
    supported: readBoolean(record, "supported") ?? true,
    updateStandard: normalizeStandard(readString(record, "updateStandard")),
    updatedAt: readString(record, "updatedAt"),
    version: readString(record, "version") || "1",
    ...(readString(record, "versionCode") ? { versionCode: readString(record, "versionCode") } : {}),
  };
}

export function mapReleasePage(
  value: unknown,
  page: number,
  pageSize: number,
): AppUpdateReleasePage {
  const record = asRecord(value);
  const pageInfo = asRecord(record.pageInfo);
  const items = readItems(value).map(mapRelease).filter(isDefined);
  return {
    items,
    pageInfo: readPageInfo(pageInfo, page, pageSize, items.length),
  };
}

export function mapRelease(value: unknown): AppUpdateReleaseRecord | undefined {
  const record = asRecord(value);
  const version = readString(record, "version");
  if (!version) {
    return undefined;
  }
  return {
    ...(readString(record, "downloadUrl") ? { downloadUrl: readString(record, "downloadUrl") } : {}),
    channel: normalizeChannel(readString(record, "channel")),
    id: readString(record, "id") || version,
    mandatory: readBoolean(record, "mandatory") ?? false,
    ...(readString(record, "manifestUrl") ? { manifestUrl: readString(record, "manifestUrl") } : {}),
    ...(readString(record, "minimumSupportedVersion")
      ? { minimumSupportedVersion: readString(record, "minimumSupportedVersion") }
      : {}),
    publishedAt: readString(record, "publishedAt"),
    ...(readString(record, "publishedBy") ? { publishedBy: readString(record, "publishedBy") } : {}),
    ...(readString(record, "releaseNotes") ? { releaseNotes: readString(record, "releaseNotes") } : {}),
    ...(readString(record, "releaseNotesUrl")
      ? { releaseNotesUrl: readString(record, "releaseNotesUrl") }
      : {}),
    rolloutPercentage: readNumber(record, "rolloutPercentage") ?? 100,
    ...(readString(record, "sha256") ? { sha256: readString(record, "sha256") } : {}),
    ...(readString(record, "sha512") ? { sha512: readString(record, "sha512") } : {}),
    ...(readString(record, "sizeBytes") ? { sizeBytes: readString(record, "sizeBytes") } : {}),
    status: normalizeReleaseStatus(readString(record, "status")),
    version,
    ...(readString(record, "versionCode") ? { versionCode: readString(record, "versionCode") } : {}),
  };
}

export function mapSummary(value: unknown, fallbackAppId: string): AppUpdateAppSummary {
  const record = asRecord(value);
  const platforms = readItems(record.platforms)
    .map(mapPlatformSummary)
    .filter(isDefined);
  const missing = readItems(record.missingPlatforms)
    .map((entry) => (typeof entry === "string" ? normalizePlatform(entry) : undefined))
    .filter(isDefined);
  // Counts the backend did not report stay absent: deriving them from the rows
  // on screen would publish a page size (or a zero) as a coverage figure.
  const publishedCount = readNumber(record, "publishedCount");
  const targetCount = readNumber(record, "targetCount");
  return {
    appId: readString(record, "appId") || fallbackAppId,
    missingPlatforms: missing,
    platforms,
    ...(publishedCount === undefined ? {} : { publishedCount }),
    ...(targetCount === undefined ? {} : { targetCount }),
  };
}

function mapPlatformSummary(value: unknown): AppUpdatePlatformSummary | undefined {
  const record = asRecord(value);
  const platform = normalizePlatform(readString(record, "platform"));
  if (!platform) {
    return undefined;
  }
  return {
    ...(readString(record, "currentVersion")
      ? { currentVersion: readString(record, "currentVersion") }
      : {}),
    platform,
    publishedCount: readNumber(record, "publishedCount") ?? 0,
    rolloutPercentage: readNumber(record, "rolloutPercentage") ?? 100,
    rolloutState: normalizeRolloutState(readString(record, "rolloutState")),
    supported: readBoolean(record, "supported") ?? true,
    targetCount: readNumber(record, "targetCount") ?? 0,
  };
}

export function requireTarget(
  value: unknown,
  platform: AppUpdatePlatform,
  architecture: AppUpdateArchitecture,
): AppUpdateTargetRecord {
  const target = mapTarget(value);
  if (!target) {
    throw new AppUpdateServiceError(
      "unknown",
      `update target ${platform}/${architecture} response is missing`,
    );
  }
  return target;
}

/* -------------------------------- failures -------------------------------- */

export function classifyAppUpdateError(error: unknown): AppUpdateErrorKind {
  if (error instanceof AppUpdateServiceError) {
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

export function isAppUpdateForbidden(error: unknown): boolean {
  const kind = classifyAppUpdateError(error);
  return kind === "forbidden" || kind === "unauthorized";
}

export function isAppUpdateUnavailable(error: unknown): boolean {
  return classifyAppUpdateError(error) === "unavailable";
}

/** Human text of a normalized failure; the page localizes the generic cases. */
export function appUpdateErrorText(error: unknown): string {
  if (error instanceof AppUpdateServiceError) {
    return error.message;
  }
  const record = asRecord(error);
  return readString(record, "message", "detail", "title");
}

/* -------------------------------- helpers --------------------------------- */

function call<T>(operation: string, run: () => Promise<T>): Promise<T> {
  return run().catch((error: unknown) => {
    throw normalizeError(operation, error);
  });
}

function normalizeError(operation: string, error: unknown): AppUpdateServiceError {
  if (error instanceof AppUpdateServiceError) {
    return error;
  }
  const record = asRecord(error);
  const status = readNumber(record, "status", "statusCode");
  const message = readString(record, "message", "detail", "title")
    || `application update ${operation} failed`;
  const kind = classifyAppUpdateError(error);
  return new AppUpdateServiceError(kind, message, status);
}

function idempotencyParams(): { idempotencyKey: string } {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return { idempotencyKey: cryptoApi.randomUUID() };
  }
  return {
    idempotencyKey: `update-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
  };
}

function issue(code: AppUpdateIssueCode, field: string): AppUpdateIssue {
  return { code, field };
}

function isIntegerInRange(value: string, min: number, max: number): boolean {
  const parsed = Number(value.trim());
  return value.trim() !== ""
    && Number.isInteger(parsed)
    && parsed >= min
    && parsed <= max;
}

function toInteger(value: string, fallback: number): number {
  const parsed = Number(value.trim());
  return value.trim() !== "" && Number.isInteger(parsed) ? parsed : fallback;
}

function readPageInfo(
  pageInfo: Record<string, unknown>,
  page: number,
  pageSize: number,
  itemCount: number,
): AppUpdateTargetPage["pageInfo"] {
  const totalItems = readCount(pageInfo, "totalItems");
  const resolvedPage = Math.max(1, readNumber(pageInfo, "page") ?? page);
  const resolvedPageSize = Math.max(1, readNumber(pageInfo, "pageSize") ?? pageSize);
  return {
    hasMore: readBoolean(pageInfo, "hasMore")
      ?? (totalItems === undefined
        ? itemCount >= resolvedPageSize
        : resolvedPage * resolvedPageSize < totalItems),
    page: resolvedPage,
    pageSize: resolvedPageSize,
    ...(totalItems === undefined ? {} : { totalItems }),
  };
}

function normalizePlatform(value: string): AppUpdatePlatform | undefined {
  const normalized = value.trim().toLowerCase();
  if (!normalized) {
    return undefined;
  }
  return APP_UPDATE_PLATFORMS.includes(normalized as AppUpdatePlatform)
    ? (normalized as AppUpdatePlatform)
    : (PLATFORM_PATTERN.test(normalized) ? "generic" : undefined);
}

function normalizeArchitecture(value: string): AppUpdateArchitecture | undefined {
  const normalized = value.trim().toLowerCase();
  return APP_UPDATE_ARCHITECTURES.includes(normalized as AppUpdateArchitecture)
    ? (normalized as AppUpdateArchitecture)
    : undefined;
}

function normalizeChannel(value: string): AppUpdateChannel {
  const normalized = value.trim().toLowerCase();
  return APP_UPDATE_CHANNELS.includes(normalized as AppUpdateChannel)
    ? (normalized as AppUpdateChannel)
    : "stable";
}

function normalizeDeliveryKind(value: string): AppUpdateDeliveryKind {
  const normalized = value.trim().toLowerCase();
  return APP_UPDATE_DELIVERY_KINDS.includes(normalized as AppUpdateDeliveryKind)
    ? (normalized as AppUpdateDeliveryKind)
    : "unclassified";
}

function normalizeProvider(value: string): AppUpdateProvider {
  const normalized = value.trim().toLowerCase();
  return APP_UPDATE_PROVIDERS.includes(normalized as AppUpdateProvider)
    ? (normalized as AppUpdateProvider)
    : "deployments";
}

function normalizeStandard(value: string): AppUpdateStandard {
  const normalized = value.trim().toLowerCase();
  return APP_UPDATE_STANDARDS.includes(normalized as AppUpdateStandard)
    ? (normalized as AppUpdateStandard)
    : "generic-in-app";
}

function normalizeRolloutState(value: string): AppUpdateRolloutState {
  const normalized = value.trim().toLowerCase();
  return APP_UPDATE_ROLLOUT_STATES.includes(normalized as AppUpdateRolloutState)
    ? (normalized as AppUpdateRolloutState)
    : "active";
}

function normalizeReleaseStatus(value: string): AppUpdateReleaseStatus {
  const normalized = value.trim().toLowerCase();
  return APP_UPDATE_RELEASE_STATUSES.includes(normalized as AppUpdateReleaseStatus)
    ? (normalized as AppUpdateReleaseStatus)
    : "published";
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

function readNumber(
  record: Record<string, unknown>,
  ...keys: readonly string[]
): number | undefined {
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

function readCount(
  record: Record<string, unknown>,
  ...keys: readonly string[]
): number | undefined {
  const value = readNumber(record, ...keys);
  return value !== undefined && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

function readBoolean(
  record: Record<string, unknown>,
  ...keys: readonly string[]
): boolean | undefined {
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

/** Platforms the workbench must render even when the app has no target yet. */
export function listUpdatePlatformsIncludingMandatory(
  targets: readonly AppUpdateTargetRecord[],
): AppUpdatePlatform[] {
  const present = new Set(targets.map((target) => target.platform));
  return APP_UPDATE_PLATFORMS.filter(
    (platform) => present.has(platform) || APP_UPDATE_MANDATORY_PLATFORMS.includes(platform),
  );
}

/** Architectures the console offers for a target row. */
export function listTargetArchitectures(
  platform: AppUpdatePlatform,
): readonly AppUpdateArchitecture[] {
  return appUpdateArchitecturesFor(platform);
}

/** Merge two release pages without duplicating a record. */
export function mergeReleasePages(
  loaded: readonly AppUpdateReleaseRecord[],
  incoming: readonly AppUpdateReleaseRecord[],
): AppUpdateReleaseRecord[] {
  const byId = new Map(loaded.map((release) => [release.id, release]));
  for (const release of incoming) {
    byId.set(release.id, release);
  }
  return [...byId.values()];
}
