import { getSdkworkAppstoreBackendSdkClient } from "@sdkwork/cloudroutes-pc-commons/runtime";

import type {
  AppStoreDownloadGrant,
  AppStoreDownloadGrantPage,
  AppStoreDownloadGrantQuery,
  AppStoreDownloadGrantService,
  AppStoreDownloadTicket,
  AppStoreOperatorReason,
  AppStoreRelease,
  AppStoreReleaseArtifact,
  AppStoreReleasePage,
  AppStoreReleaseQuery,
  AppStoreReleaseRollout,
  AppStoreReleaseService,
  AppStoreRolloutInput,
} from "../types/appstore-releases";

/** App Store operator transport seam (structural, so tests inject recorders). */
export interface AppStoreReleaseTransport {
  releases: {
    appstore: {
      releases: {
        list(params?: {
          q?: string;
          status?: "draft" | "submitted" | "approved" | "published" | "retired";
          platform?: string;
          listingId?: string;
          cursor?: string;
          pageSize?: number;
        }): Promise<unknown>;
        retrieve(releaseId: string): Promise<unknown>;
        artifacts: { list(releaseId: string, params?: { pageSize?: number }): Promise<unknown> };
        admin: {
          retire(
            releaseId: string,
            body: Record<string, unknown>,
            params: { idempotencyKey: string },
          ): Promise<unknown>;
          rollout: {
            update(releaseId: string, body: Record<string, unknown>): Promise<unknown>;
          };
        };
      };
    };
  };
  downloadGrants: {
    appstore: {
      downloadGrants: {
        create(body: Record<string, unknown>, params: { idempotencyKey: string }): Promise<unknown>;
        admin: {
          list(params?: {
            status?: "active" | "consumed" | "expired" | "revoked";
            listingId?: string;
            releaseId?: string;
            cursor?: string;
            pageSize?: number;
          }): Promise<unknown>;
          revoke(
            grantId: string,
            body: Record<string, unknown>,
            params: { idempotencyKey: string },
          ): Promise<unknown>;
        };
      };
    };
  };
}

export type AppStoreReleaseErrorKind =
  | "unauthorized"
  | "forbidden"
  | "not-found"
  | "conflict"
  | "unavailable"
  | "validation"
  | "unknown";

/** Normalized failure the release and download panels switch on. */
export class AppStoreReleaseServiceError extends Error {
  readonly kind: AppStoreReleaseErrorKind;
  readonly status?: number;

  constructor(kind: AppStoreReleaseErrorKind, message: string, status?: number) {
    super(message);
    this.name = "AppStoreReleaseServiceError";
    this.kind = kind;
    if (status !== undefined) {
      this.status = status;
    }
  }
}

const RELEASE_PAGE_SIZE = 50;
const GRANT_PAGE_SIZE = 50;
const RELEASE_STATUSES = ["draft", "submitted", "approved", "published", "retired"] as const;
const GRANT_STATUSES = ["active", "consumed", "expired", "revoked"] as const;
const ROLLOUT_STRATEGIES = new Set(["full", "staged", "pause"]);

type AppStoreReleaseStatusFilter = (typeof RELEASE_STATUSES)[number];
type AppStoreGrantStatusFilter = (typeof GRANT_STATUSES)[number];

function releaseStatusFilter(value: string | undefined): AppStoreReleaseStatusFilter | undefined {
  const normalized = value?.trim().toLowerCase();
  return RELEASE_STATUSES.find((status) => status === normalized);
}

function grantStatusFilter(value: string | undefined): AppStoreGrantStatusFilter | undefined {
  const normalized = value?.trim().toLowerCase();
  return GRANT_STATUSES.find((status) => status === normalized);
}

/**
 * Build the App Center release operations over the generated appstore client.
 *
 * Only the SDK call lives here; the panels own presentation. Every write that the
 * backend records in its operator audit ledger is validated locally first so the
 * operator gets an immediate, localized error instead of a round trip.
 */
export function createAppStoreReleaseService(
  transport: AppStoreReleaseTransport,
): AppStoreReleaseService {
  const releases = transport.releases.appstore.releases;

  return {
    async listReleases(query) {
      const payload = await call("releases.list", () =>
        releases.list({
          ...(query?.q?.trim() ? { q: query.q.trim() } : {}),
          ...(releaseStatusFilter(query?.releaseStatus)
            ? { status: releaseStatusFilter(query?.releaseStatus) }
            : {}),
          ...(query?.platform?.trim() ? { platform: query.platform.trim() } : {}),
          ...(query?.listingId?.trim() ? { listingId: query.listingId.trim() } : {}),
          ...(query?.cursor ? { cursor: query.cursor } : {}),
          pageSize: query?.pageSize ?? RELEASE_PAGE_SIZE,
        }),
      );
      return mapReleasePage(payload);
    },

    async getRelease(releaseId) {
      requireValue(releaseId, "releaseId");
      const payload = await call("releases.retrieve", () => releases.retrieve(releaseId));
      return mapSingleRelease(payload, releaseId);
    },

    async listArtifacts(releaseId) {
      requireValue(releaseId, "releaseId");
      const payload = await call("releases.artifacts.list", () =>
        releases.artifacts.list(releaseId, { pageSize: 200 }),
      );
      return readArray(payload).map(mapArtifact).filter(defined);
    },

    async retireRelease(releaseId, reason) {
      requireValue(releaseId, "releaseId");
      requireReason(reason);
      await call("releases.admin.retire", () =>
        releases.admin.retire(releaseId, reasonBody(reason), { idempotencyKey: idempotencyKey() }),
      );
    },

    async updateRollout(releaseId, input) {
      requireValue(releaseId, "releaseId");
      if (!ROLLOUT_STRATEGIES.has(input.rolloutStrategy)) {
        throw new AppStoreReleaseServiceError("validation", "unsupported rollout strategy");
      }
      if (
        !Number.isInteger(input.targetPercentage) ||
        input.targetPercentage < 0 ||
        input.targetPercentage > 100
      ) {
        throw new AppStoreReleaseServiceError(
          "validation",
          "targetPercentage must be an integer between 0 and 100",
        );
      }
      if (input.rolloutStrategy === "pause") {
        requireReason(input);
      }
      await call("releases.admin.rollout.update", () =>
        releases.admin.rollout.update(releaseId, {
          rolloutStrategy: input.rolloutStrategy,
          targetPercentage: input.targetPercentage,
          ...reasonBody(input),
        }),
      );
    },

    async createDownloadTicket(artifactId) {
      requireValue(artifactId, "artifactId");
      const payload = await call("downloadGrants.create", () =>
        transport.downloadGrants.appstore.downloadGrants.create(
          { artifactId },
          { idempotencyKey: idempotencyKey() },
        ),
      );
      return mapTicket(payload);
    },
  };
}

/** Build the App Center download-grant inventory over the same client. */
export function createAppStoreDownloadGrantService(
  transport: AppStoreReleaseTransport,
): AppStoreDownloadGrantService {
  const grants = transport.downloadGrants.appstore.downloadGrants.admin;

  return {
    async listGrants(query) {
      const payload = await call("downloadGrants.admin.list", () =>
        grants.list({
          ...(grantStatusFilter(query?.grantStatus)
            ? { status: grantStatusFilter(query?.grantStatus) }
            : {}),
          ...(query?.listingId?.trim() ? { listingId: query.listingId.trim() } : {}),
          ...(query?.releaseId?.trim() ? { releaseId: query.releaseId.trim() } : {}),
          ...(query?.cursor ? { cursor: query.cursor } : {}),
          pageSize: query?.pageSize ?? GRANT_PAGE_SIZE,
        }),
      );
      return mapGrantPage(payload);
    },

    async revokeGrant(grantId, reason) {
      requireValue(grantId, "grantId");
      requireReason(reason);
      await call("downloadGrants.admin.revoke", () =>
        grants.revoke(grantId, reasonBody(reason), { idempotencyKey: idempotencyKey() }),
      );
    },
  };
}

/** Resolve the configured release service from the shared client. */
export function getAppStoreReleaseService(): AppStoreReleaseService {
  return createAppStoreReleaseService(
    getSdkworkAppstoreBackendSdkClient() as unknown as AppStoreReleaseTransport,
  );
}

/** Resolve the configured download-grant service from the shared client. */
export function getAppStoreDownloadGrantService(): AppStoreDownloadGrantService {
  return createAppStoreDownloadGrantService(
    getSdkworkAppstoreBackendSdkClient() as unknown as AppStoreReleaseTransport,
  );
}

export function isAppStoreReleaseForbidden(error: unknown): boolean {
  return error instanceof AppStoreReleaseServiceError &&
    (error.kind === "forbidden" || error.kind === "unauthorized");
}

export function isAppStoreReleaseUnavailable(error: unknown): boolean {
  return error instanceof AppStoreReleaseServiceError &&
    (error.kind === "unavailable" || error.kind === "unknown");
}

function requireValue(value: string, field: string): void {
  if (!value?.trim()) {
    throw new AppStoreReleaseServiceError("validation", `${field} is required`);
  }
}

function requireReason(reason: AppStoreOperatorReason): void {
  if (!reason.reasonCode?.trim() && !reason.reasonDetail?.trim()) {
    throw new AppStoreReleaseServiceError("validation", "a reason is required");
  }
}

function reasonBody(reason: AppStoreOperatorReason): Record<string, unknown> {
  return {
    ...(reason.reasonCode?.trim() ? { reasonCode: reason.reasonCode.trim() } : {}),
    ...(reason.reasonDetail?.trim() ? { reasonDetail: reason.reasonDetail.trim() } : {}),
  };
}

function idempotencyKey(): string {
  return `appstore-release-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function mapReleasePage(payload: unknown): AppStoreReleasePage {
  const container = asRecord(asRecord(payload).data ?? payload);
  const items = Array.isArray(container.items)
    ? container.items
    : Array.isArray(asRecord(payload).items)
      ? (asRecord(payload).items as unknown[])
      : [];
  const pageInfo = asRecord(container.pageInfo);
  const nextCursor = readString(pageInfo.nextCursor);
  const hasMore = readBoolean(pageInfo.hasMore) ?? Boolean(nextCursor);
  return {
    items: items.map(mapRelease).filter(defined),
    hasMore,
    ...(nextCursor ? { nextCursor } : {}),
  };
}

function mapSingleRelease(payload: unknown, fallbackId: string): AppStoreRelease | undefined {
  const container = asRecord(payload);
  const item = asRecord(container.item ?? asRecord(container.data).item ?? container);
  return mapRelease(item) ?? (fallbackId ? mapRelease(container) : undefined);
}

function mapRelease(value: unknown): AppStoreRelease | undefined {
  const record = asRecord(value);
  const releaseId = readString(record.id ?? record.releaseId ?? record.release_id);
  if (!releaseId) {
    return undefined;
  }
  const rollout = asRecord(record.rollout);
  const mappedRollout = readString(rollout.rolloutStrategy ?? rollout.rollout_strategy)
    ? mapRollout(rollout, releaseId)
    : undefined;
  return {
    releaseId,
    releaseNo: readString(record.releaseNo ?? record.release_no) ?? releaseId,
    listingId: readString(record.listingId ?? record.listing_id) ?? "",
    channelId: readString(record.channelId ?? record.channel_id) ?? "",
    versionName: readString(record.versionName ?? record.version_name) ?? "",
    versionCode: readString(record.versionCode ?? record.version_code) ?? "",
    ...(readString(record.buildNumber ?? record.build_number)
      ? { buildNumber: readString(record.buildNumber ?? record.build_number) }
      : {}),
    releaseStatus: (readString(record.releaseStatus ?? record.release_status) ?? "unknown").toLowerCase(),
    ...(readString(record.minimumOsVersion ?? record.minimum_os_version)
      ? { minimumOsVersion: readString(record.minimumOsVersion ?? record.minimum_os_version) }
      : {}),
    ...(readString(record.publishedAt ?? record.published_at)
      ? { publishedAt: readString(record.publishedAt ?? record.published_at) }
      : {}),
    ...(readString(record.retiredAt ?? record.retired_at)
      ? { retiredAt: readString(record.retiredAt ?? record.retired_at) }
      : {}),
    ...(readString(record.updatedAt ?? record.updated_at)
      ? { updatedAt: readString(record.updatedAt ?? record.updated_at) }
      : {}),
    ...(mappedRollout ? { rollout: mappedRollout } : {}),
  };
}

function mapRollout(value: Record<string, unknown>, releaseId: string): AppStoreReleaseRollout {
  return {
    releaseId,
    rolloutStrategy: (readString(value.rolloutStrategy ?? value.rollout_strategy) ?? "unknown").toLowerCase(),
    rolloutStatus: (readString(value.rolloutStatus ?? value.rollout_status) ?? "unknown").toLowerCase(),
    targetPercentage: readNumber(value.targetPercentage ?? value.target_percentage) ?? 0,
    currentPercentage: readNumber(value.currentPercentage ?? value.current_percentage) ?? 0,
    ...(readString(value.startedAt ?? value.started_at)
      ? { startedAt: readString(value.startedAt ?? value.started_at) }
      : {}),
    ...(readString(value.pausedAt ?? value.paused_at)
      ? { pausedAt: readString(value.pausedAt ?? value.paused_at) }
      : {}),
    ...(readString(value.completedAt ?? value.completed_at)
      ? { completedAt: readString(value.completedAt ?? value.completed_at) }
      : {}),
  };
}

function mapArtifact(value: unknown): AppStoreReleaseArtifact | undefined {
  const record = asRecord(value);
  const artifactId = readString(record.id ?? record.artifactId ?? record.artifact_id);
  if (!artifactId) {
    return undefined;
  }
  return {
    artifactId,
    artifactNo: readString(record.artifactNo ?? record.artifact_no) ?? artifactId,
    platform: readString(record.platform) ?? "",
    architecture: readString(record.architecture) ?? "",
    packageFormat: readString(record.packageFormat ?? record.package_format) ?? "",
    artifactStatus: (readString(record.artifactStatus ?? record.artifact_status) ?? "unknown").toLowerCase(),
    fileSizeBytes: readString(record.fileSizeBytes ?? record.file_size_bytes) ?? "0",
    checksumSha256: readString(record.checksumSha256 ?? record.checksum_sha256) ?? "",
  };
}

function mapTicket(payload: unknown): AppStoreDownloadTicket {
  const container = asRecord(payload);
  const item = asRecord(container.item ?? asRecord(container.data).item ?? container);
  const delivery = asRecord(item.delivery ?? item);
  const downloadUrl = readString(delivery.downloadUrl ?? delivery.download_url);
  if (!downloadUrl) {
    throw new AppStoreReleaseServiceError("unknown", "the backend returned no download location");
  }
  return {
    downloadUrl,
    downloadUrlExpiresAt: readString(delivery.downloadUrlExpiresAt ?? delivery.download_url_expires_at) ?? "",
    platform: readString(delivery.platform) ?? "",
    architecture: readString(delivery.architecture) ?? "",
    packageFormat: readString(delivery.packageFormat ?? delivery.package_format) ?? "",
    fileSizeBytes: readString(delivery.fileSizeBytes ?? delivery.file_size_bytes) ?? "0",
    checksumSha256: readString(delivery.checksumSha256 ?? delivery.checksum_sha256) ?? "",
  };
}

function mapGrantPage(payload: unknown): AppStoreDownloadGrantPage {
  const container = asRecord(asRecord(payload).data ?? payload);
  const items = Array.isArray(container.items)
    ? container.items
    : Array.isArray(asRecord(payload).items)
      ? (asRecord(payload).items as unknown[])
      : [];
  const pageInfo = asRecord(container.pageInfo);
  const nextCursor = readString(pageInfo.nextCursor);
  const hasMore = readBoolean(pageInfo.hasMore) ?? Boolean(nextCursor);
  return {
    items: items.map(mapGrant).filter(defined),
    hasMore,
    ...(nextCursor ? { nextCursor } : {}),
  };
}

function mapGrant(value: unknown): AppStoreDownloadGrant | undefined {
  const record = asRecord(value);
  const grantId = readString(record.id ?? record.grantId ?? record.grant_id);
  if (!grantId) {
    return undefined;
  }
  return {
    grantId,
    grantNo: readString(record.grantNo ?? record.grant_no) ?? grantId,
    listingId: readString(record.listingId ?? record.listing_id) ?? "",
    releaseId: readString(record.releaseId ?? record.release_id) ?? "",
    artifactId: readString(record.artifactId ?? record.artifact_id) ?? "",
    ...(readString(record.userId ?? record.user_id)
      ? { userId: readString(record.userId ?? record.user_id) }
      : {}),
    grantStatus: (readString(record.grantStatus ?? record.grant_status) ?? "unknown").toLowerCase(),
    grantReason: (readString(record.grantReason ?? record.grant_reason) ?? "unknown").toLowerCase(),
    ...(readString(record.expiresAt ?? record.expires_at)
      ? { expiresAt: readString(record.expiresAt ?? record.expires_at) }
      : {}),
    ...(readString(record.consumedAt ?? record.consumed_at)
      ? { consumedAt: readString(record.consumedAt ?? record.consumed_at) }
      : {}),
    downloadCount: readNumber(record.downloadCount ?? record.download_count) ?? 0,
    maxDownloadCount: readNumber(record.maxDownloadCount ?? record.max_download_count) ?? 0,
    ...(readString(record.createdAt ?? record.created_at)
      ? { createdAt: readString(record.createdAt ?? record.created_at) }
      : {}),
  };
}

function readArray(value: unknown): unknown[] {
  const container = asRecord(asRecord(value).data ?? value);
  if (Array.isArray(container.items)) {
    return container.items as unknown[];
  }
  if (Array.isArray(asRecord(value).items)) {
    return asRecord(value).items as unknown[];
  }
  return [];
}

async function call<T>(operation: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const record = asRecord(error);
    const status = readNumber(record.status ?? record.statusCode ?? record.status_code);
    const detail = readString(record.detail ?? record.message) ?? `${operation} failed`;
    if (status === 401) {
      throw new AppStoreReleaseServiceError("unauthorized", detail, status);
    }
    if (status === 403) {
      throw new AppStoreReleaseServiceError("forbidden", detail, status);
    }
    if (status === 404) {
      throw new AppStoreReleaseServiceError("not-found", detail, status);
    }
    if (status === 409) {
      throw new AppStoreReleaseServiceError("conflict", detail, status);
    }
    if (status === 400 || status === 422) {
      throw new AppStoreReleaseServiceError("validation", detail, status);
    }
    if (status === 429 || status === 502 || status === 503 || status === 504) {
      throw new AppStoreReleaseServiceError("unavailable", detail, status);
    }
    throw new AppStoreReleaseServiceError("unknown", detail, status);
  }
}

function defined<T>(value: T | undefined): value is T {
  return value !== undefined;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? value as Record<string, unknown> : {};
}

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function readNumber(value: unknown): number | undefined {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function readBoolean(value: unknown): boolean | undefined {
  if (typeof value === "boolean") {
    return value;
  }
  if (value === 1 || value === "1" || value === "true") {
    return true;
  }
  if (value === 0 || value === "0" || value === "false") {
    return false;
  }
  return undefined;
}
