import type {
  DeploymentApplicationStatus,
  DeploymentHistoryKind,
  DeploymentHistoryStatus,
  DeploymentHistoryStrategy,
  DeploymentHistoryTarget,
} from "./deployment-history";

/**
 * Copy for the deployment history surface.
 *
 * Kept in its own module because the ledger has a vocabulary of its own
 * (deployment status, delivery kind, platform target, rollout strategy). The
 * application catalog interface composes it once, so both locale catalogs are
 * forced to translate every term the page can print.
 */
export interface DeploymentHistoryMessages {
  /** Row action in the deployment applications list. */
  action: string;
  title: string;
  description: string;
  /** `{name}` and `{id}` are the application name and decimal application id. */
  subtitleTemplate: string;
  /** Fallback when the application fact sheet could not be read. */
  subtitleFallbackTemplate: string;
  appLoadError: string;
  viewApplication: string;
  refresh: string;
  retry: string;
  loadError: string;
  loadErrorForbidden: string;
  loadErrorNotFound: string;
  loadErrorUnavailable: string;
  emptyTitle: string;
  emptyDescription: string;
  filteredEmptyTitle: string;
  filteredEmptyDescription: string;
  clearFilters: string;
  searchPlaceholder: string;
  rollbackBadge: string;
  summaryTitle: string;
  summary: {
    appStatus: string;
    appKind: string;
    environment: string;
    latestRelease: string;
    deployments: string;
    lastDeployment: string;
  };
  recordsTitle: string;
  recordsDescription: string;
  columns: {
    status: string;
    version: string;
    environment: string;
    kind: string;
    startedAt: string;
    duration: string;
  };
  filters: {
    label: string;
    all: string;
    inProgress: string;
    live: string;
    failed: string;
    rolledBack: string;
    environment: string;
    allEnvironments: string;
    /** `{loaded}` / `{total}` scope of a client-side filter over a paged ledger. */
    loadedHintTemplate: string;
    /** Variant used when the backend does not publish a total. */
    loadedHintUnknownTotalTemplate: string;
  };
  detail: {
    title: string;
    deploymentId: string;
    appId: string;
    releaseId: string;
    platformTargetId: string;
    siteId: string;
    platformReviewRef: string;
    rollbackFrom: string;
    strategy: string;
    percentage: string;
    createdAt: string;
    startedAt: string;
    completedAt: string;
    updatedAt: string;
    duration: string;
    copy: string;
    copied: string;
  };
  /** Accessible disclosure labels; `{version}` names the record. */
  rowExpandTemplate: string;
  rowCollapseTemplate: string;
  duration: {
    secondsTemplate: string;
    minutesTemplate: string;
    hoursTemplate: string;
    inProgress: string;
    unknown: string;
  };
  footer: {
    loadMore: string;
    loadingMore: string;
    allLoaded: string;
    /** `{count}` is the number of rows surviving the active filters. */
    filteredCountTemplate: string;
  };
  statuses: Record<DeploymentHistoryStatus, string>;
  kinds: Record<DeploymentHistoryKind, string>;
  targets: Record<DeploymentHistoryTarget, string>;
  strategies: Record<DeploymentHistoryStrategy, string>;
  /** Standard lifecycle environments; a custom environment prints as-is. */
  environments: Record<string, string>;
  appStatuses: Record<DeploymentApplicationStatus, string>;
}
