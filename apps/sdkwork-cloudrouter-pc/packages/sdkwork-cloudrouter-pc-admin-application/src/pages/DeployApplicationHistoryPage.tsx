import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  RefreshCw,
  Rocket,
  Search,
  Undo2,
} from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  DescriptionDetails,
  DescriptionItem,
  DescriptionList,
  DescriptionTerm,
  EmptyState,
  Input,
  StatusBadge,
  StatusNotice,
  Tabs,
  TabsList,
  TabsTrigger,
  type DataTableColumn,
  type StatusBadgeVariant,
} from "@sdkwork/ui-pc-react";

import {
  AppCenterCursorFooter,
  AppCenterListHeader,
  AppCenterLoadFailure,
  appCenterTableSlots,
  cursorCountText,
} from "../components/AppCenterListShell";
import { useApplicationCatalogMessages, type ApplicationCatalogMessages } from "../i18n";
import { deployAppKindMessageKey } from "../services/deploy-application-filter";
import {
  classifyDeploymentHistoryError,
  deploymentApplicationStatus,
  deploymentDurationMs,
  deploymentHistoryGroup,
  getDeploymentHistoryService,
  isDeploymentHistoryForbidden,
  isDeploymentInProgress,
  matchesDeploymentHistoryFilter,
  mergeDeploymentHistoryPages,
  sortDeploymentEnvironments,
} from "../services/deployment-history";
import { templateMessage } from "../services/message-template";
import type {
  DeploymentApplicationSummary,
  DeploymentHistoryFilterId,
  DeploymentHistoryPage,
  DeploymentHistoryPageInfo,
  DeploymentHistoryRecord,
  DeploymentHistoryService,
  DeploymentHistoryStatus,
} from "../types/deployment-history";
import {
  DEPLOYMENT_HISTORY_FILTERS,
  DEPLOYMENT_HISTORY_PAGE_SIZE,
} from "../types/deployment-history";
import type { DeploymentHistoryMessages } from "../types/deployment-history-messages";

const ALL_ENVIRONMENTS = "__all__";

/** The App Center list the history page returns to. */
export const DEPLOY_APPLICATION_LIST_ROUTE = "/admin/applications/deploy";

type ApplicationState =
  | { status: "loading" }
  | { error: unknown; status: "error" }
  | { status: "ready"; value: DeploymentApplicationSummary };

type HistoryState =
  | { status: "loading" }
  | { error: unknown; status: "error" }
  | {
    items: DeploymentHistoryRecord[];
    pageInfo: DeploymentHistoryPageInfo;
    status: "ready";
  };

/**
 * Deployment history for one deployment application.
 *
 * The page answers "what shipped, when, and how did it end?" for the resource an
 * operator picked in the App Center list. It is a server-paged ledger
 * (`deployments.list`) presented as a scannable table with the summary facts
 * above it and the full record inside each row's disclosure.
 *
 * The Deploy list operation exposes only `page` and `page_size`, so status,
 * environment, and text filters apply to the records actually loaded. That scope
 * is stated next to the filters and the page offers "load more" rather than
 * pretending the client can filter the whole ledger. A small page size would
 * make those filters nearly useless, so one page is the largest window the API
 * accepts and older records are appended on demand.
 *
 * Everything is injected: the service owns the SDK read, and the host owns
 * navigation. The component itself never constructs a client, never builds a
 * URL, and never assumes a router.
 */
export function DeployApplicationHistoryPage({
  appId,
  onBack,
  onOpenApplication,
  service,
}: {
  /** Deploy application uuid (`AppResponse.id`), never the decimal id. */
  appId: string;
  /** Host navigation back to the deployment applications list. */
  onBack?: () => void;
  /** Host navigation to the application detail page. */
  onOpenApplication?: () => void;
  /** Test/extension seam: override the ledger read. */
  service?: DeploymentHistoryService;
}) {
  const messages = useApplicationCatalogMessages();
  const copy = messages.deploymentHistory;
  const serviceRef = useRef(service);
  serviceRef.current = service;

  const [applicationState, setApplicationState] = useState<ApplicationState>({ status: "loading" });
  const [historyState, setHistoryState] = useState<HistoryState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);
  const [statusFilter, setStatusFilter] = useState<DeploymentHistoryFilterId>("all");
  const [environmentFilter, setEnvironmentFilter] = useState(ALL_ENVIRONMENTS);
  const [query, setQuery] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState<unknown>();

  const resolveService = useCallback(
    () => serviceRef.current ?? getDeploymentHistoryService(),
    [],
  );

  // The application fact sheet titles the page. It is a second, independent
  // read: a failure here degrades the subtitle, not the ledger.
  useEffect(() => {
    let cancelled = false;
    setApplicationState({ status: "loading" });
    void resolveService()
      .retrieveApplication(appId)
      .then((value) => {
        if (!cancelled) {
          setApplicationState({ status: "ready", value });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setApplicationState({ error, status: "error" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [appId, reloadToken, resolveService]);

  // First ledger window. Every refresh replaces the loaded window; "load more"
  // is the only way to grow it because offset pages are server-owned.
  useEffect(() => {
    let cancelled = false;
    setHistoryState({ status: "loading" });
    setLoadMoreError(undefined);
    void resolveService()
      .list(appId, { page: 1, pageSize: DEPLOYMENT_HISTORY_PAGE_SIZE })
      .then((page) => {
        if (!cancelled) {
          setHistoryState({
            items: [...page.items],
            pageInfo: page.pageInfo,
            status: "ready",
          });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setHistoryState({ error, status: "error" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [appId, reloadToken, resolveService]);

  const allItems = historyState.status === "ready" ? historyState.items : [];
  const pageInfo = historyState.status === "ready" ? historyState.pageInfo : undefined;
  const loading = historyState.status === "loading";

  const environments = useMemo(() => {
    const values = new Set<string>();
    for (const item of allItems) {
      if (item.environment) {
        values.add(item.environment);
      }
    }
    return sortDeploymentEnvironments(values);
  }, [allItems]);

  // Keep the environment control truthful when a refresh drops the selected
  // environment from the loaded window.
  useEffect(() => {
    if (environmentFilter !== ALL_ENVIRONMENTS && !environments.includes(environmentFilter)) {
      setEnvironmentFilter(ALL_ENVIRONMENTS);
    }
  }, [environmentFilter, environments]);

  const scopedItems = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return allItems.filter((item) => {
      if (environmentFilter !== ALL_ENVIRONMENTS && item.environment !== environmentFilter) {
        return false;
      }
      if (!keyword) {
        return true;
      }
      return [
        item.version,
        item.id,
        item.releaseId,
        item.platformReviewRef,
        item.rollbackFromDeploymentId,
      ].some((value) => value?.toLowerCase().includes(keyword));
    });
  }, [allItems, environmentFilter, query]);

  const counts = useMemo<Record<DeploymentHistoryFilterId, number>>(() => {
    const value: Record<DeploymentHistoryFilterId, number> = {
      all: scopedItems.length,
      "in-progress": 0,
      live: 0,
      failed: 0,
      "rolled-back": 0,
    };
    for (const item of scopedItems) {
      const group = deploymentHistoryGroup(item);
      if (group !== "other") {
        value[group] += 1;
      }
    }
    return value;
  }, [scopedItems]);

  const visibleItems = useMemo(
    () => scopedItems.filter((item) => matchesDeploymentHistoryFilter(item, statusFilter)),
    [scopedItems, statusFilter],
  );

  const filtersActive = statusFilter !== "all"
    || environmentFilter !== ALL_ENVIRONMENTS
    || query.trim() !== "";
  const hasMore = Boolean(pageInfo?.hasMore);

  const clearFilters = () => {
    setStatusFilter("all");
    setEnvironmentFilter(ALL_ENVIRONMENTS);
    setQuery("");
  };

  const loadMore = useCallback(async () => {
    if (historyState.status !== "ready" || loadingMore) {
      return;
    }
    setLoadingMore(true);
    setLoadMoreError(undefined);
    try {
      const page: DeploymentHistoryPage = await resolveService().list(appId, {
        page: historyState.pageInfo.page + 1,
        pageSize: historyState.pageInfo.pageSize,
      });
      setHistoryState((current) => current.status === "ready"
        ? {
          items: mergeDeploymentHistoryPages(current.items, page.items),
          pageInfo: page.pageInfo,
          status: "ready",
        }
        : current);
    } catch (error: unknown) {
      setLoadMoreError(error);
    } finally {
      setLoadingMore(false);
    }
  }, [appId, historyState, loadingMore, resolveService]);

  const application = applicationState.status === "ready" ? applicationState.value : undefined;
  const applicationStatus = deploymentApplicationStatus(application?.appStatus);
  const subtitle = application
    ? templateMessage(copy.subtitleTemplate, {
      id: application.deployApplicationId ?? application.id,
      name: application.name,
    })
    : templateMessage(copy.subtitleFallbackTemplate, { id: appId });

  const totalCount = pageInfo?.totalItems ?? allItems.length;
  const latestDeployment = allItems[0];
  const latestDeploymentAt = latestDeployment
    ? formatDateTime(latestDeployment.startedAt ?? latestDeployment.createdAt)
    : "—";

  const loadedText = cursorCountText(messages, allItems.length, pageInfo?.totalItems);
  const filteredText = visibleItems.length !== allItems.length
    ? ` · ${templateMessage(copy.footer.filteredCountTemplate, {
      count: String(visibleItems.length),
    })}`
    : "";
  const allLoadedText = historyState.status === "ready" && !hasMore && allItems.length > 0
    ? ` · ${copy.footer.allLoaded}`
    : "";
  const footerCountText = historyState.status === "ready"
    ? `${loadedText}${filteredText}${allLoadedText}`
    : "…";

  const filterScopeHint = historyState.status === "ready"
    && hasMore
    && filtersActive
    ? templateMessage(
      pageInfo?.totalItems === undefined
        ? copy.filters.loadedHintUnknownTotalTemplate
        : copy.filters.loadedHintTemplate,
      {
        loaded: String(allItems.length),
        total: String(pageInfo?.totalItems ?? ""),
      },
    )
    : undefined;

  const columns = useMemo<DataTableColumn<DeploymentHistoryRecord>[]>(() => [
    {
      cell: (item) => (
        <div className="flex flex-col items-start gap-1">
          <StatusBadge
            label={deploymentStatusLabel(copy, item.status)}
            showIcon
            status={item.status.toLowerCase()}
            variant={deploymentStatusVariant(item.status)}
          />
          {item.rollbackFromDeploymentId ? (
            <span className="inline-flex items-center gap-1 text-[11px] text-[var(--sdk-color-state-warning)]">
              <Undo2 className="h-3 w-3" />
              {copy.rollbackBadge}
            </span>
          ) : null}
        </div>
      ),
      header: copy.columns.status,
      id: "status",
      width: 150,
    },
    {
      cell: (item) => (
        <div className="min-w-0">
          <div className="truncate font-mono text-sm font-medium text-[var(--sdk-color-text-primary)]">
            {item.version || "—"}
          </div>
          {item.releaseId ? (
            <div
              className="truncate font-mono text-[11px] text-[var(--sdk-color-text-muted)]"
              title={item.releaseId}
            >
              {shortId(item.releaseId)}
            </div>
          ) : null}
        </div>
      ),
      header: copy.columns.version,
      id: "version",
      width: 170,
    },
    {
      cell: (item) => (
        <Badge variant="secondary">
          {environmentLabel(copy, item.environment)}
        </Badge>
      ),
      header: copy.columns.environment,
      id: "environment",
      width: 120,
    },
    {
      cell: (item) => (
        <div className="min-w-0">
          <div className="truncate text-sm text-[var(--sdk-color-text-primary)]">
            {item.kind ? copy.kinds[item.kind] : "—"}
          </div>
          {item.target ? (
            <div className="truncate text-[11px] text-[var(--sdk-color-text-muted)]">
              {copy.targets[item.target]}
            </div>
          ) : null}
        </div>
      ),
      header: copy.columns.kind,
      id: "kind",
      width: 170,
    },
    {
      cell: (item) => (
        <div className="min-w-0">
          <div className="truncate text-sm text-[var(--sdk-color-text-primary)]">
            {formatDateTime(item.startedAt ?? item.createdAt)}
          </div>
          {item.completedAt ? (
            <div className="truncate text-[11px] text-[var(--sdk-color-text-muted)]">
              {formatDateTime(item.completedAt)}
            </div>
          ) : null}
        </div>
      ),
      header: copy.columns.startedAt,
      id: "startedAt",
      width: 190,
    },
    {
      cell: (item) => (
        <span className="text-sm tabular-nums text-[var(--sdk-color-text-secondary)]">
          {deploymentDurationText(item, copy)}
        </span>
      ),
      header: copy.columns.duration,
      id: "duration",
      width: 130,
    },
  ], [copy]);

  return (
    <div
      className="flex h-full min-h-0 flex-col gap-5"
      data-deploy-application-history={appId}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {onBack ? (
            <Button
              aria-label={messages.back}
              onClick={onBack}
              size="sm"
              type="button"
              variant="ghost"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          ) : null}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-semibold text-[var(--sdk-color-text-primary)]">
                {copy.title}
              </h1>
              {application ? (
                <StatusBadge
                  label={appStatusLabel(copy, applicationStatus)}
                  showIcon
                  status={applicationStatus.toLowerCase()}
                  variant={appStatusVariant(applicationStatus)}
                />
              ) : null}
            </div>
            <p className="truncate text-sm text-[var(--sdk-color-text-muted)]">{subtitle}</p>
            <p className="text-sm text-[var(--sdk-color-text-muted)]">{copy.description}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenApplication ? (
            <Button onClick={onOpenApplication} type="button" variant="outline">
              <ExternalLink className="h-4 w-4" />
              {copy.viewApplication}
            </Button>
          ) : null}
          <Button
            aria-busy={loading || undefined}
            disabled={loading}
            onClick={() => setReloadToken((token) => token + 1)}
            type="button"
            variant="outline"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {copy.refresh}
          </Button>
        </div>
      </header>

      {applicationState.status === "error" ? (
        <StatusNotice tone="warning">{copy.appLoadError}</StatusNotice>
      ) : null}

      <section
        aria-label={copy.summaryTitle}
        className="rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-4"
      >
        <DescriptionList columns={3}>
          <DescriptionItem>
            <DescriptionTerm>{copy.summary.appStatus}</DescriptionTerm>
            <DescriptionDetails>
              {application ? (
                <StatusBadge
                  label={appStatusLabel(copy, applicationStatus)}
                  showIcon
                  status={applicationStatus.toLowerCase()}
                  variant={appStatusVariant(applicationStatus)}
                />
              ) : "—"}
            </DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{copy.summary.appKind}</DescriptionTerm>
            <DescriptionDetails>
              {application?.appKind
                ? appKindLabel(messages, application.appKind)
                : "—"}
            </DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{copy.summary.environment}</DescriptionTerm>
            <DescriptionDetails>
              {application?.defaultEnvironment
                ? environmentLabel(copy, application.defaultEnvironment)
                : "—"}
            </DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{copy.summary.latestRelease}</DescriptionTerm>
            <DescriptionDetails mono>
              {application?.latestReleaseTag ?? "—"}
            </DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{copy.summary.deployments}</DescriptionTerm>
            <DescriptionDetails>
              <span className="text-lg font-semibold tabular-nums">
                {loading ? "…" : String(totalCount)}
              </span>
            </DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{copy.summary.lastDeployment}</DescriptionTerm>
            <DescriptionDetails>{loading ? "…" : latestDeploymentAt}</DescriptionDetails>
          </DescriptionItem>
        </DescriptionList>
      </section>

      <section className="flex min-h-0 flex-1 flex-col gap-3">
        <AppCenterListHeader
          description={copy.recordsDescription}
          title={copy.recordsTitle}
          toolbar={(
            <>
              <label className="relative w-full min-w-0 sm:w-64">
                <span className="sr-only">{copy.searchPlaceholder}</span>
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sdk-color-text-muted)]"
                />
                <Input
                  aria-label={copy.searchPlaceholder}
                  className="pl-9"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={copy.searchPlaceholder}
                  value={query}
                />
              </label>
              {environments.length > 1 ? (
                <select
                  aria-label={copy.filters.environment}
                  className="h-9 min-w-32 rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] px-3 text-sm text-[var(--sdk-color-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sdk-color-border-focus)]"
                  onChange={(event) => setEnvironmentFilter(event.target.value)}
                  value={environmentFilter}
                >
                  <option value={ALL_ENVIRONMENTS}>{copy.filters.allEnvironments}</option>
                  {environments.map((environment) => (
                    <option key={environment} value={environment}>
                      {environmentLabel(copy, environment)}
                    </option>
                  ))}
                </select>
              ) : null}
            </>
          )}
        />

        <Tabs
          onValueChange={(value) => setStatusFilter(value as DeploymentHistoryFilterId)}
          value={statusFilter}
        >
          <TabsList
            aria-label={copy.filters.label}
            className="h-auto w-full flex-wrap justify-start"
            data-deployment-history-filters
          >
            {DEPLOYMENT_HISTORY_FILTERS.map((filter) => (
              <TabsTrigger
                className="min-w-0 gap-1.5 px-3"
                data-deployment-history-filter={filter}
                key={filter}
                value={filter}
              >
                {filterLabel(copy, filter)}
                <span className="rounded-full bg-[var(--sdk-color-surface-panel-muted)] px-1.5 text-[11px] tabular-nums text-[var(--sdk-color-text-muted)]">
                  {counts[filter]}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {filterScopeHint ? (
          <p className="text-xs text-[var(--sdk-color-text-muted)]" data-deployment-history-filter-scope>
            {filterScopeHint}
          </p>
        ) : null}

        {historyState.status === "error" ? (
          <AppCenterLoadFailure
            message={historyErrorMessage(copy, historyState.error)}
            onRetry={() => setReloadToken((token) => token + 1)}
            retryLabel={copy.retry}
          />
        ) : (
          <>
            <DataTable
              className="min-h-0 flex-1"
              columns={columns}
              emptyDescription={allItems.length === 0
                ? copy.emptyDescription
                : copy.filteredEmptyDescription}
              emptyState={allItems.length === 0 ? undefined : (
                <EmptyState
                  actions={(
                    <Button onClick={clearFilters} size="sm" type="button" variant="outline">
                      {copy.clearFilters}
                    </Button>
                  )}
                  description={copy.filteredEmptyDescription}
                  title={copy.filteredEmptyTitle}
                />
              )}
              emptyTitle={allItems.length === 0 ? copy.emptyTitle : copy.filteredEmptyTitle}
              footer={(
                <AppCenterCursorFooter
                  countText={footerCountText}
                  hasMore={hasMore}
                  loadMoreLabel={copy.footer.loadMore}
                  loading={loadingMore}
                  loadingLabel={copy.footer.loadingMore}
                  onLoadMore={() => { void loadMore(); }}
                />
              )}
              getRowExpandLabel={(item, _index, expanded) => templateMessage(
                expanded ? copy.rowCollapseTemplate : copy.rowExpandTemplate,
                { version: item.version || item.id },
              )}
              getRowId={(item) => item.id}
              loading={loading}
              renderExpandedRow={(item) => (
                <DeploymentHistoryDetail copy={copy} record={item} />
              )}
              rowDetailLabel={copy.detail.title}
              rows={[...visibleItems]}
              slotProps={appCenterTableSlots()}
              stickyHeader
            />

            {loadMoreError ? (
              <StatusNotice tone="danger">
                <span className="flex flex-wrap items-center gap-3">
                  <span>{historyErrorMessage(copy, loadMoreError)}</span>
                  <Button
                    onClick={() => { void loadMore(); }}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    {copy.retry}
                  </Button>
                </span>
              </StatusNotice>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}

/**
 * Host entry for the deployment history route.
 *
 * The page is router-free; this wrapper is the only place that knows the route
 * parameter and the two navigation targets Cloud Router owns.
 */
export function CloudRouterDeployApplicationHistoryPage() {
  const { appId } = useParams<{ appId?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  if (!appId) {
    return null;
  }
  const returnPath = historyReturnPath(location.state) ?? DEPLOY_APPLICATION_LIST_ROUTE;
  return (
    <DeployApplicationHistoryPage
      appId={appId}
      onBack={() => navigate(returnPath)}
      onOpenApplication={() => navigate(
        `${DEPLOY_APPLICATION_LIST_ROUTE}/${encodeURIComponent(appId)}`,
      )}
    />
  );
}

/**
 * The list URL the history action came from.
 *
 * The list owns filter/page state in its own URL, so returning to a bare list
 * route would silently drop the operator's filters. Only an internal admin path
 * is accepted: router state is caller-controlled, and a history page must never
 * become an open redirect. The drill-down lists (`/admin/iam/.../applications`)
 * are internal too, so a tenant or organization view returns where it left off.
 */
function historyReturnPath(state: unknown): string | undefined {
  if (!state || typeof state !== "object") {
    return undefined;
  }
  const from = (state as { from?: unknown }).from;
  return typeof from === "string" && /^\/admin\/(?!\/)/u.test(from)
    ? from
    : undefined;
}

/* -------------------------------- detail row ------------------------------- */

function DeploymentHistoryDetail({
  copy,
  record,
}: {
  copy: DeploymentHistoryMessages;
  record: DeploymentHistoryRecord;
}) {
  return (
    <div
      className="space-y-4 rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel-muted)] px-4 py-4"
      data-deployment-history-detail={record.id}
    >
      <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--sdk-color-text-primary)]">
        <Rocket className="h-4 w-4" />
        {copy.detail.title}
      </h3>
      <dl className="grid gap-x-6 gap-y-3 md:grid-cols-2 xl:grid-cols-3">
        <DetailField
          copy={copy}
          label={copy.detail.deploymentId}
          mono
          value={record.id}
        />
        <DetailField
          copy={copy}
          label={copy.detail.appId}
          mono
          {...(record.appId ? { value: record.appId } : {})}
        />
        <DetailField
          copy={copy}
          label={copy.detail.releaseId}
          mono
          {...(record.releaseId ? { value: record.releaseId } : {})}
        />
        <DetailField
          copy={copy}
          label={copy.detail.platformTargetId}
          mono
          {...(record.platformTargetId ? { value: record.platformTargetId } : {})}
        />
        <DetailField
          copy={copy}
          label={copy.detail.siteId}
          mono
          {...(record.siteId ? { value: record.siteId } : {})}
        />
        <DetailField
          copy={copy}
          label={copy.detail.platformReviewRef}
          mono
          {...(record.platformReviewRef ? { value: record.platformReviewRef } : {})}
        />
        <DetailField
          copy={copy}
          label={copy.detail.rollbackFrom}
          mono
          {...(record.rollbackFromDeploymentId
            ? { value: record.rollbackFromDeploymentId }
            : {})}
        />
        <DetailField
          label={copy.detail.strategy}
          value={record.strategy ? copy.strategies[record.strategy] : undefined}
        />
        <DetailField
          label={copy.detail.percentage}
          value={record.percentage === undefined ? undefined : `${record.percentage}%`}
        />
        <DetailField
          label={copy.detail.duration}
          value={deploymentDurationText(record, copy)}
        />
        <DetailField
          label={copy.detail.createdAt}
          value={formatDateTime(record.createdAt)}
        />
        <DetailField
          label={copy.detail.startedAt}
          value={formatDateTime(record.startedAt)}
        />
        <DetailField
          label={copy.detail.completedAt}
          value={formatDateTime(record.completedAt)}
        />
        <DetailField
          label={copy.detail.updatedAt}
          value={formatDateTime(record.updatedAt)}
        />
      </dl>
    </div>
  );
}

function DetailField({
  copy,
  label,
  mono = false,
  value,
}: {
  copy?: DeploymentHistoryMessages;
  label: string;
  mono?: boolean;
  value?: string;
}) {
  const resolved = value && value.trim() !== "" ? value : "—";
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--sdk-color-text-muted)]">
        {label}
      </dt>
      <dd
        className={[
          "m-0 flex min-w-0 items-center gap-1 text-sm text-[var(--sdk-color-text-primary)]",
          mono ? "font-mono text-xs" : "",
        ].join(" ")}
      >
        <span className="min-w-0 break-all">{resolved}</span>
        {copy && value && value !== "—" ? (
          <CopyValue copiedLabel={copy.detail.copied} copyLabel={copy.detail.copy} value={value} />
        ) : null}
      </dd>
    </div>
  );
}

/* ---------------------------------- copy ---------------------------------- */

function CopyValue({
  copiedLabel,
  copyLabel,
  value,
}: {
  copiedLabel: string;
  copyLabel: string;
  value: string;
}) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      return;
    }
    void navigator.clipboard.writeText(value).then(() => {
      setCopied(true);
      globalThis.setTimeout(() => setCopied(false), 2000);
    }).catch(() => undefined);
  };
  return (
    <Button
      aria-label={`${copyLabel} ${value}`}
      className="h-6 w-6 shrink-0"
      onClick={copy}
      size="sm"
      title={copied ? copiedLabel : copyLabel}
      type="button"
      variant="ghost"
    >
      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
    </Button>
  );
}

/* -------------------------------- helpers --------------------------------- */

function filterLabel(copy: DeploymentHistoryMessages, filter: DeploymentHistoryFilterId): string {
  switch (filter) {
    case "in-progress":
      return copy.filters.inProgress;
    case "live":
      return copy.filters.live;
    case "failed":
      return copy.filters.failed;
    case "rolled-back":
      return copy.filters.rolledBack;
    default:
      return copy.filters.all;
  }
}

function deploymentStatusLabel(
  copy: DeploymentHistoryMessages,
  status: DeploymentHistoryStatus,
): string {
  return copy.statuses[status];
}

function deploymentStatusVariant(status: DeploymentHistoryStatus): StatusBadgeVariant {
  switch (status) {
    case "LIVE":
    case "ACTIVE":
    case "APPROVED":
      return "success";
    case "PENDING":
    case "SUBMITTING":
    case "PENDING_REVIEW":
    case "IN_REVIEW":
    case "DEGRADED":
    case "ROLLED_BACK":
      return "warning";
    case "FAILED":
    case "REJECTED":
      return "danger";
    case "CANCELLED":
      return "secondary";
    default:
      return "default";
  }
}

function appStatusLabel(copy: DeploymentHistoryMessages, status: string): string {
  return copy.appStatuses[deploymentApplicationStatus(status)];
}

function appStatusVariant(status: string): StatusBadgeVariant {
  switch (deploymentApplicationStatus(status)) {
    case "ACTIVE":
      return "success";
    case "READY":
    case "PAUSED":
      return "warning";
    case "FAILED":
      return "danger";
    case "ARCHIVED":
      return "secondary";
    default:
      return "default";
  }
}

function appKindLabel(messages: ApplicationCatalogMessages, kind: string): string {
  const key = deployAppKindMessageKey(kind);
  return key ? messages.deployFilters.kinds[key] : kind;
}

function environmentLabel(copy: DeploymentHistoryMessages, environment: string): string {
  if (!environment) {
    return "—";
  }
  return copy.environments[environment.toLowerCase()] ?? environment;
}

function deploymentDurationText(
  record: DeploymentHistoryRecord,
  copy: DeploymentHistoryMessages,
): string {
  if (isDeploymentInProgress(record) && !record.completedAt) {
    return copy.duration.inProgress;
  }
  const duration = deploymentDurationMs(record);
  if (duration === undefined) {
    return copy.duration.unknown;
  }
  const seconds = Math.max(1, Math.round(duration / 1000));
  if (seconds < 60) {
    return templateMessage(copy.duration.secondsTemplate, { seconds: String(seconds) });
  }
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return templateMessage(copy.duration.minutesTemplate, {
      minutes: String(minutes),
      seconds: String(seconds % 60),
    });
  }
  return templateMessage(copy.duration.hoursTemplate, {
    hours: String(Math.floor(minutes / 60)),
    minutes: String(minutes % 60),
  });
}

function historyErrorMessage(copy: DeploymentHistoryMessages, error: unknown): string {
  if (isDeploymentHistoryForbidden(error)) {
    return copy.loadErrorForbidden;
  }
  switch (classifyDeploymentHistoryError(error)) {
    case "not-found":
      return copy.loadErrorNotFound;
    case "unavailable":
      return copy.loadErrorUnavailable;
    default:
      return copy.loadError;
  }
}

function formatDateTime(value: string | undefined): string {
  if (!value) {
    return "—";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(parsed);
}

function shortId(value: string): string {
  return value.length <= 12 ? value : `${value.slice(0, 8)}…${value.slice(-3)}`;
}
