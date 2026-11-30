/**
 * Deployment history domain vocabulary.
 *
 * A deployment application owns one delivery ledger: every `deployment.create`
 * appends an immutable record that explains what was attempted, against which
 * release, in which environment, and how it ended. The Deploy app API exposes
 * that ledger as an offset page (`deployments.list`), so this module keeps the
 * wire shape at the boundary and gives the console a stable, typed record to
 * render and filter.
 *
 * The status vocabulary mirrors `DeploymentStatus` in
 * `sdkwork-deployments-app-sdk`; it is restated here (with `UNKNOWN`) so a newer
 * backend enum can never make a row disappear or crash a badge.
 */

/** Lifecycle of one deployment attempt. */
export type DeploymentHistoryStatus =
  | "PENDING"
  | "SUBMITTING"
  | "PENDING_REVIEW"
  | "IN_REVIEW"
  | "REJECTED"
  | "APPROVED"
  | "LIVE"
  | "ACTIVE"
  | "DEGRADED"
  | "FAILED"
  | "ROLLED_BACK"
  | "CANCELLED"
  | "UNKNOWN";

/** What the deployment delivers. */
export type DeploymentHistoryKind =
  | "ARTIFACT_RELEASE"
  | "SITE_CONFIG"
  | "TLS_CONFIG"
  | "MINIPROGRAM_REVIEW"
  | "STORE_SUBMISSION"
  | "OTA_DISTRIBUTION"
  | "ENTERPRISE_DISTRIBUTION"
  | "CONTAINER_ROLLOUT";

/** Where the deployment lands. */
export type DeploymentHistoryTarget =
  | "WEB_NODE"
  | "CONTAINER"
  | "WECHAT_REVIEW"
  | "DOUYIN_REVIEW"
  | "APP_STORE_CONNECT"
  | "TESTFLIGHT"
  | "OTA"
  | "ENTERPRISE"
  | "HARMONYOS_STORE";

/** How traffic is moved to the new release. */
export type DeploymentHistoryStrategy = "IMMEDIATE" | "PERCENTAGE" | "MANUAL_APPROVAL";

/** Lifecycle state of the application the ledger belongs to. */
export type DeploymentApplicationStatus =
  | "ACTIVE"
  | "READY"
  | "PAUSED"
  | "FAILED"
  | "ARCHIVED"
  | "UNKNOWN";

/** One deployment record as the console reads it. */
export interface DeploymentHistoryRecord {
  /** Deploy deployment uuid. */
  id: string;
  /** Owning deployment application uuid. */
  appId?: string;
  /** Semantic release version the deployment carries. */
  version: string;
  /** Lifecycle environment (`production`, `staging`, ...). */
  environment: string;
  status: DeploymentHistoryStatus;
  kind?: DeploymentHistoryKind;
  target?: DeploymentHistoryTarget;
  strategy?: DeploymentHistoryStrategy;
  /** Rollout percentage for a percentage strategy. */
  percentage?: number;
  /** Release uuid the deployment references. */
  releaseId?: string;
  /** Platform target uuid the deployment references. */
  platformTargetId?: string;
  /** Site uuid the deployment references. */
  siteId?: string;
  /** Upstream review reference for store/mini-program deployments. */
  platformReviewRef?: string;
  /** Deployment this attempt rolled back from, when the record is a rollback. */
  rollbackFromDeploymentId?: string;
  startedAt?: string;
  completedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

/** Server-owned page window for the ledger. */
export interface DeploymentHistoryPageInfo {
  page: number;
  pageSize: number;
  /** Decimal int64 wire value parsed into a safe count. */
  totalItems?: number;
  hasMore: boolean;
}

/** One page of deployment records. */
export interface DeploymentHistoryPage {
  items: readonly DeploymentHistoryRecord[];
  pageInfo: DeploymentHistoryPageInfo;
}

/** Identity and lifecycle facts of the owning deployment application. */
export interface DeploymentApplicationSummary {
  /** Deploy application uuid. */
  id: string;
  /** Decimal application id, printed exactly as the wire carried it. */
  deployApplicationId?: string;
  name: string;
  slug?: string;
  appKind?: string;
  appStatus?: string;
  defaultEnvironment?: string;
  latestReleaseTag?: string;
  updatedAt?: string;
}

/** Offset page input for `deployments.list`. */
export interface DeploymentHistoryQuery {
  page?: number;
  pageSize?: number;
}

/**
 * Transport seam for the history read.
 *
 * Declared structurally so tests can supply a recorder while production uses
 * the generated `@sdkwork/deployments-app-sdk` client the portal runtime
 * already owns.
 */
export interface DeploymentHistoryTransport {
  app: {
    retrieve(appId: string): Promise<unknown>;
  };
  deployment: {
    list(appId: string, params?: DeploymentHistoryQuery): Promise<unknown>;
  };
}

/** Read operations the history surface consumes. */
export interface DeploymentHistoryService {
  retrieveApplication(appId: string): Promise<DeploymentApplicationSummary>;
  list(appId: string, query?: DeploymentHistoryQuery): Promise<DeploymentHistoryPage>;
}

/** Stable failure kinds the page switches on. */
export type DeploymentHistoryErrorKind =
  | "unauthorized"
  | "forbidden"
  | "not-found"
  | "unavailable"
  | "unknown";

/** How the history table narrows its already-loaded records. */
export type DeploymentHistoryFilterId =
  | "all"
  | "in-progress"
  | "live"
  | "failed"
  | "rolled-back";

/** Every filter chip, in product order. */
export const DEPLOYMENT_HISTORY_FILTERS: readonly DeploymentHistoryFilterId[] = [
  "all",
  "in-progress",
  "live",
  "failed",
  "rolled-back",
];

/** The window requested per history page. */
export const DEPLOYMENT_HISTORY_PAGE_SIZE = 100;
