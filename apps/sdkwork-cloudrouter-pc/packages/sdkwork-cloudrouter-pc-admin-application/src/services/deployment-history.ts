import { getSdkworkDeploymentsAppSdkClient } from "@sdkwork/cloudroutes-pc-commons/runtime";

import type {
  DeploymentApplicationStatus,
  DeploymentApplicationSummary,
  DeploymentHistoryErrorKind,
  DeploymentHistoryFilterId,
  DeploymentHistoryKind,
  DeploymentHistoryPage,
  DeploymentHistoryPageInfo,
  DeploymentHistoryQuery,
  DeploymentHistoryRecord,
  DeploymentHistoryService,
  DeploymentHistoryStatus,
  DeploymentHistoryStrategy,
  DeploymentHistoryTarget,
  DeploymentHistoryTransport,
} from "../types/deployment-history";
import { DEPLOYMENT_HISTORY_PAGE_SIZE } from "../types/deployment-history";

/**
 * Deployment ledger read.
 *
 * The Deploy app API owns the ledger: `GET /app/v3/api/apps/{appId}/deployments`
 * is an offset page and `GET /app/v3/api/apps/{appId}` returns the application
 * the page titles itself with. This service performs those two reads through the
 * generated SDK client the portal runtime injects, normalizes the wire shape,
 * and exposes the failure kinds the page renders instead of leaking transport
 * errors into components.
 *
 * Filtering is intentionally client-side over the records already loaded: the
 * generated `deployments.list` operation publishes only `page` and `page_size`,
 * so pretending otherwise would produce a filter that disagrees with the server.
 * The page therefore loads more pages on demand and tells the operator exactly
 * which window the filter covers.
 */

const KNOWN_STATUSES: ReadonlySet<DeploymentHistoryStatus> = new Set([
  "PENDING",
  "SUBMITTING",
  "PENDING_REVIEW",
  "IN_REVIEW",
  "REJECTED",
  "APPROVED",
  "LIVE",
  "ACTIVE",
  "DEGRADED",
  "FAILED",
  "ROLLED_BACK",
  "CANCELLED",
]);

const KNOWN_KINDS: ReadonlySet<DeploymentHistoryKind> = new Set([
  "ARTIFACT_RELEASE",
  "SITE_CONFIG",
  "TLS_CONFIG",
  "MINIPROGRAM_REVIEW",
  "STORE_SUBMISSION",
  "OTA_DISTRIBUTION",
  "ENTERPRISE_DISTRIBUTION",
  "CONTAINER_ROLLOUT",
]);

const KNOWN_TARGETS: ReadonlySet<DeploymentHistoryTarget> = new Set([
  "WEB_NODE",
  "CONTAINER",
  "WECHAT_REVIEW",
  "DOUYIN_REVIEW",
  "APP_STORE_CONNECT",
  "TESTFLIGHT",
  "OTA",
  "ENTERPRISE",
  "HARMONYOS_STORE",
]);

const KNOWN_STRATEGIES: ReadonlySet<DeploymentHistoryStrategy> = new Set([
  "IMMEDIATE",
  "PERCENTAGE",
  "MANUAL_APPROVAL",
]);

const KNOWN_APP_STATUSES: ReadonlySet<DeploymentApplicationStatus> = new Set([
  "ACTIVE",
  "READY",
  "PAUSED",
  "FAILED",
  "ARCHIVED",
]);

/** In-flight statuses; their duration is not final yet. */
const IN_PROGRESS_STATUSES: ReadonlySet<DeploymentHistoryStatus> = new Set([
  "PENDING",
  "SUBMITTING",
  "PENDING_REVIEW",
  "IN_REVIEW",
  "APPROVED",
]);

/**
 * Standard lifecycle order for the environment filter.
 *
 * Alphabetical order would put `demo` before `development` and `production`
 * before `staging`, which hides the promotion path an operator reasons about.
 * Custom environments follow the standard ones alphabetically.
 */
const ENVIRONMENT_ORDER: readonly string[] = [
  "development",
  "test",
  "staging",
  "demo",
  "production",
  "sandbox",
];

/** A normalized, typed failure the history page can explain. */
export class DeploymentHistoryServiceError extends Error {
  readonly kind: DeploymentHistoryErrorKind;
  readonly status?: number;

  constructor(kind: DeploymentHistoryErrorKind, message: string, status?: number) {
    super(message);
    this.name = "DeploymentHistoryServiceError";
    this.kind = kind;
    if (status !== undefined) {
      this.status = status;
    }
  }
}

/** Build the ledger read on top of one transport. */
export function createDeploymentHistoryService(
  transport: DeploymentHistoryTransport,
): DeploymentHistoryService {
  return {
    async retrieveApplication(appId) {
      const payload = await call("retrieveApplication", () => transport.app.retrieve(appId));
      return mapDeploymentApplication(payload, appId);
    },

    async list(appId, query) {
      const page = normalizePositiveInteger(query?.page) ?? 1;
      const pageSize = normalizePositiveInteger(query?.pageSize) ?? DEPLOYMENT_HISTORY_PAGE_SIZE;
      const payload = await call("list", () =>
        transport.deployment.list(appId, { page, pageSize }));
      return mapDeploymentHistoryPage(payload, page, pageSize);
    },
  };
}

let defaultService: DeploymentHistoryService | null = null;

/** Shared ledger read backed by the generated Deploy app SDK client. */
export function getDeploymentHistoryService(): DeploymentHistoryService {
  if (!defaultService) {
    defaultService = createDeploymentHistoryService(getSdkworkDeploymentsAppSdkClient());
  }
  return defaultService;
}

/** Test/extension seam: drop the cached default service. */
export function resetDeploymentHistoryService(): void {
  defaultService = null;
}

/** `true` when the ledger refused the caller (401/403). */
export function isDeploymentHistoryForbidden(error: unknown): boolean {
  const kind = classifyDeploymentHistoryError(error);
  return kind === "forbidden" || kind === "unauthorized";
}

/** `true` when the deployment service is not mounted in this deployment. */
export function isDeploymentHistoryUnavailable(error: unknown): boolean {
  return classifyDeploymentHistoryError(error) === "unavailable";
}

/** Normalize a transport failure into the vocabulary the page switches on. */
export function classifyDeploymentHistoryError(error: unknown): DeploymentHistoryErrorKind {
  if (error instanceof DeploymentHistoryServiceError) {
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

/** The application lifecycle status as a closed label vocabulary. */
export function deploymentApplicationStatus(
  value: string | undefined,
): DeploymentApplicationStatus {
  const normalized = (value ?? "").trim().toUpperCase();
  return KNOWN_APP_STATUSES.has(normalized as DeploymentApplicationStatus)
    ? (normalized as DeploymentApplicationStatus)
    : "UNKNOWN";
}

/** The filter bucket a record belongs to for the status chips. */
export function deploymentHistoryGroup(
  record: DeploymentHistoryRecord,
): Exclude<DeploymentHistoryFilterId, "all"> | "other" {
  if (record.status === "ROLLED_BACK") {
    return "rolled-back";
  }
  switch (record.status) {
    case "LIVE":
    case "ACTIVE":
    case "DEGRADED":
      // A successful deployment that rolled another one back is still live,
      // but an operator looking for rollbacks expects it in that bucket. A
      // failed rollback stays under "failed" because the attempt did not land.
      return record.rollbackFromDeploymentId ? "rolled-back" : "live";
    case "FAILED":
    case "REJECTED":
    case "CANCELLED":
      return "failed";
    case "PENDING":
    case "SUBMITTING":
    case "PENDING_REVIEW":
    case "IN_REVIEW":
    case "APPROVED":
      return "in-progress";
    default:
      return "other";
  }
}

/** `true` when the record matches one status chip. */
export function matchesDeploymentHistoryFilter(
  record: DeploymentHistoryRecord,
  filter: DeploymentHistoryFilterId,
): boolean {
  return filter === "all" || deploymentHistoryGroup(record) === filter;
}

/** `true` while the attempt has not reached a terminal state. */
export function isDeploymentInProgress(record: DeploymentHistoryRecord): boolean {
  return IN_PROGRESS_STATUSES.has(record.status);
}

/**
 * Wall-clock duration of a finished attempt.
 *
 * `completedAt` is the only reliable end marker; a missing or backwards pair
 * yields `undefined` so the table prints "—" instead of a negative number.
 */
export function deploymentDurationMs(record: DeploymentHistoryRecord): number | undefined {
  const start = parseInstant(record.startedAt ?? record.createdAt);
  const end = parseInstant(record.completedAt);
  if (start === undefined || end === undefined || end < start) {
    return undefined;
  }
  return end - start;
}

/** Newest-first order used by both the table and the merged load-more pages. */
export function sortDeploymentHistory(
  items: readonly DeploymentHistoryRecord[],
): DeploymentHistoryRecord[] {
  return [...items].sort((left, right) => {
    const delta = deploymentSortTime(right) - deploymentSortTime(left);
    if (delta !== 0) {
      return delta;
    }
    return right.id.localeCompare(left.id);
  });
}

/** Environment options in lifecycle order, then custom names alphabetically. */
export function sortDeploymentEnvironments(
  environments: Iterable<string>,
): string[] {
  const rank = new Map(ENVIRONMENT_ORDER.map((value, index) => [value, index]));
  return [...environments].sort((left, right) => {
    const leftRank = rank.get(left.toLowerCase());
    const rightRank = rank.get(right.toLowerCase());
    if (leftRank !== undefined || rightRank !== undefined) {
      return (leftRank ?? Number.MAX_SAFE_INTEGER) - (rightRank ?? Number.MAX_SAFE_INTEGER);
    }
    return left.localeCompare(right);
  });
}

/**
 * Append one page without duplicating a record.
 *
 * Offset pages overlap when a deployment is created between two requests: the
 * new record shifts every later row by one, so page 2 can repeat page 1's last
 * row. Deduplicating by deployment uuid keeps the table honest.
 */
export function mergeDeploymentHistoryPages(
  loaded: readonly DeploymentHistoryRecord[],
  incoming: readonly DeploymentHistoryRecord[],
): DeploymentHistoryRecord[] {
  const byId = new Map<string, DeploymentHistoryRecord>();
  for (const item of loaded) {
    byId.set(item.id, item);
  }
  for (const item of incoming) {
    // A repeated id means the offset window shifted under a concurrent
    // deployment; the later page is the fresher read of that record.
    byId.set(item.id, item);
  }
  return sortDeploymentHistory([...byId.values()]);
}

/** Map one `AppDeploymentResponse`; `undefined` when it has no stable id. */
export function mapDeploymentHistoryRecord(
  value: unknown,
): DeploymentHistoryRecord | undefined {
  const record = asRecord(value);
  const id = readString(record, "id");
  if (!id) {
    return undefined;
  }
  const percentage = readNumber(record, "percentage");
  const kind = normalizeKind(readString(record, "deploymentKind"));
  const target = normalizeTarget(readString(record, "deploymentTarget"));
  const strategy = normalizeStrategy(readString(record, "strategy"));
  return {
    id,
    ...(readString(record, "appId") ? { appId: readString(record, "appId") } : {}),
    version: readString(record, "version"),
    environment: readString(record, "environment"),
    status: normalizeStatus(readString(record, "deploymentStatus", "status")),
    ...(kind ? { kind } : {}),
    ...(target ? { target } : {}),
    ...(strategy ? { strategy } : {}),
    ...(percentage === undefined ? {} : { percentage }),
    ...(readString(record, "releaseId") ? { releaseId: readString(record, "releaseId") } : {}),
    ...(readString(record, "platformTargetId")
      ? { platformTargetId: readString(record, "platformTargetId") }
      : {}),
    ...(readString(record, "siteId") ? { siteId: readString(record, "siteId") } : {}),
    ...(readString(record, "platformReviewRef")
      ? { platformReviewRef: readString(record, "platformReviewRef") }
      : {}),
    ...(readString(record, "rollbackFromDeploymentId")
      ? { rollbackFromDeploymentId: readString(record, "rollbackFromDeploymentId") }
      : {}),
    ...(readString(record, "startedAt") ? { startedAt: readString(record, "startedAt") } : {}),
    ...(readString(record, "completedAt") ? { completedAt: readString(record, "completedAt") } : {}),
    ...(readString(record, "createdAt") ? { createdAt: readString(record, "createdAt") } : {}),
    ...(readString(record, "updatedAt") ? { updatedAt: readString(record, "updatedAt") } : {}),
  };
}

/** Map the `AppResponse` fact sheet the page uses for its header and summary. */
export function mapDeploymentApplication(
  value: unknown,
  fallbackId: string,
): DeploymentApplicationSummary {
  const record = asRecord(value);
  const id = readString(record, "id") || fallbackId;
  const deployApplicationId = readDecimalId(record, "deployApplicationId");
  return {
    id,
    ...(deployApplicationId ? { deployApplicationId } : {}),
    name: readString(record, "name", "slug") || id,
    ...(readString(record, "slug") ? { slug: readString(record, "slug") } : {}),
    ...(readString(record, "appKind") ? { appKind: readString(record, "appKind") } : {}),
    ...(readString(record, "appStatus") ? { appStatus: readString(record, "appStatus") } : {}),
    ...(readString(record, "defaultEnvironment")
      ? { defaultEnvironment: readString(record, "defaultEnvironment") }
      : {}),
    ...(readString(record, "latestReleaseTag")
      ? { latestReleaseTag: readString(record, "latestReleaseTag") }
      : {}),
    ...(readString(record, "updatedAt") ? { updatedAt: readString(record, "updatedAt") } : {}),
  };
}

/** Map one `deployments.list` page, including its server window metadata. */
export function mapDeploymentHistoryPage(
  value: unknown,
  fallbackPage: number,
  fallbackPageSize: number,
): DeploymentHistoryPage {
  const record = asRecord(value);
  const pageInfoRecord = asRecord(record.pageInfo);
  const items = sortDeploymentHistory(
    readItems(value)
      .map(mapDeploymentHistoryRecord)
      .filter((item): item is DeploymentHistoryRecord => item !== undefined),
  );
  const page = Math.max(1, readNumber(pageInfoRecord, "page") ?? fallbackPage);
  const pageSize = Math.max(1, readNumber(pageInfoRecord, "pageSize") ?? fallbackPageSize);
  const totalItems = readCount(pageInfoRecord, "totalItems", "total");
  const hasMore = readBoolean(pageInfoRecord, "hasMore")
    ?? (totalItems === undefined ? items.length >= pageSize : page * pageSize < totalItems);
  const pageInfo: DeploymentHistoryPageInfo = {
    page,
    pageSize,
    ...(totalItems === undefined ? {} : { totalItems }),
    hasMore,
  };
  return { items, pageInfo };
}

function call<T>(operation: string, run: () => Promise<T>): Promise<T> {
  return run().catch((error: unknown) => {
    throw normalizeError(operation, error);
  });
}

function normalizeError(operation: string, error: unknown): DeploymentHistoryServiceError {
  if (error instanceof DeploymentHistoryServiceError) {
    return error;
  }
  const record = asRecord(error);
  const status = readNumber(record, "status", "statusCode");
  const message = readString(record, "message", "detail", "title")
    || `deployment ${operation} failed`;
  if (status === 401) {
    return new DeploymentHistoryServiceError("unauthorized", message, status);
  }
  if (status === 403) {
    return new DeploymentHistoryServiceError("forbidden", message, status);
  }
  if (status === 404) {
    return new DeploymentHistoryServiceError("not-found", message, status);
  }
  if (status === 501 || status === 502 || status === 503 || status === 504) {
    return new DeploymentHistoryServiceError("unavailable", message, status);
  }
  const lower = message.toLowerCase();
  if (
    lower.includes("failed to fetch")
    || lower.includes("networkerror")
    || lower.includes("network error")
    || lower.includes("timeout")
    || lower.includes("offline")
  ) {
    return new DeploymentHistoryServiceError("unavailable", message, status);
  }
  return new DeploymentHistoryServiceError("unknown", message, status);
}

function normalizeStatus(value: string): DeploymentHistoryStatus {
  const normalized = value.trim().toUpperCase();
  return KNOWN_STATUSES.has(normalized as DeploymentHistoryStatus)
    ? (normalized as DeploymentHistoryStatus)
    : "UNKNOWN";
}

function normalizeKind(value: string): DeploymentHistoryKind | undefined {
  const normalized = value.trim().toUpperCase();
  return KNOWN_KINDS.has(normalized as DeploymentHistoryKind)
    ? (normalized as DeploymentHistoryKind)
    : undefined;
}

function normalizeTarget(value: string): DeploymentHistoryTarget | undefined {
  const normalized = value.trim().toUpperCase();
  return KNOWN_TARGETS.has(normalized as DeploymentHistoryTarget)
    ? (normalized as DeploymentHistoryTarget)
    : undefined;
}

function normalizeStrategy(value: string): DeploymentHistoryStrategy | undefined {
  const normalized = value.trim().toUpperCase();
  return KNOWN_STRATEGIES.has(normalized as DeploymentHistoryStrategy)
    ? (normalized as DeploymentHistoryStrategy)
    : undefined;
}

function normalizePositiveInteger(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0
    ? value
    : undefined;
}

function deploymentSortTime(record: DeploymentHistoryRecord): number {
  return parseInstant(record.startedAt)
    ?? parseInstant(record.createdAt)
    ?? parseInstant(record.updatedAt)
    ?? 0;
}

function parseInstant(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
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

/**
 * The decimal identity the history subtitle prints.
 *
 * A snowflake is past 2^53, so it never passes through `Number`; a value of
 * another shape is dropped rather than displayed as an application id.
 */
function readDecimalId(record: Record<string, unknown>, ...keys: readonly string[]): string | undefined {
  const value = readString(record, ...keys);
  return /^-?[0-9]+$/u.test(value) ? value : undefined;
}
