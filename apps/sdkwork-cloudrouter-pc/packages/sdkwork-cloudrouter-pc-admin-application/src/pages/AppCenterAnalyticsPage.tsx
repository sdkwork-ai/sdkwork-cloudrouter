import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BarChart3 } from "lucide-react";
import { DataTable, StatusNotice, type DataTableColumn } from "@sdkwork/ui-pc-react";

import {
  AppCenterListHeader,
  AppCenterLoadFailure,
  AppCenterRefreshButton,
  appCenterTableSlots,
} from "../components/AppCenterListShell";
import { useApplicationCatalogMessages } from "../i18n";
import { formatDateTime } from "../services/format";
import {
  loadAppCenterAnalytics,
  type AppCenterAnalyticsResult,
} from "../services/app-center-analytics";
import { getApplicationScaffoldService } from "../services/application-scaffolds";
import { getApplicationScaffoldAdminService } from "../services/application-scaffold-admin";
import {
  getAppStoreOperatorAnalyticsService,
  type AppStoreRecentSearch,
  type AppStoreTrendingTerm,
} from "../services/appstore-operator-analytics";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; result: AppCenterAnalyticsResult }
  | { status: "error" };

/**
 * Operations analytics for the App Center.
 *
 * The store cards are the backend's own aggregates
 * (`analytics.operator.dashboard.retrieve`), and the search section is the
 * backend's search analytics (`analytics.operator.search.retrieve`). Deploy
 * scaffold counts are filtered server totals. Nothing on this page counts the
 * rows the browser happened to load.
 */
export function AppCenterAnalyticsPage() {
  const messages = useApplicationCatalogMessages();
  const copy = messages.analytics;
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    void loadAppCenterAnalytics({
      analytics: getAppStoreOperatorAnalyticsService(),
      scaffolds: getApplicationScaffoldService(),
      scaffoldAdmin: getApplicationScaffoldAdminService(),
    }).then(
      (result) => {
        if (!cancelled) {
          setState({ status: "ready", result });
        }
      },
      () => {
        if (!cancelled) {
          setState({ status: "error" });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const result = state.status === "ready" ? state.result : undefined;
  const snapshot = result?.snapshot;
  const unknown = copy.unknownValue;

  const trendingColumns = useMemo<DataTableColumn<AppStoreTrendingTerm>[]>(() => [
    {
      id: "term",
      header: copy.searchColumns.term,
      cell: (term) => term.term,
    },
    {
      id: "rank",
      header: copy.searchColumns.rank,
      cell: (term) => (term.rank === undefined ? unknown : String(term.rank)),
    },
    {
      id: "score",
      header: copy.searchColumns.score,
      cell: (term) => (term.score === undefined ? unknown : term.score.toFixed(2)),
    },
    {
      id: "locale",
      header: copy.searchColumns.locale,
      cell: (term) => term.locale ?? unknown,
    },
  ], [copy, unknown]);

  const recentColumns = useMemo<DataTableColumn<AppStoreRecentSearch>[]>(() => [
    {
      id: "query",
      header: copy.searchColumns.query,
      cell: (search) => search.queryText,
    },
    {
      id: "results",
      header: copy.searchColumns.results,
      cell: (search) => (search.resultCount === undefined ? unknown : String(search.resultCount)),
    },
    {
      id: "searchedAt",
      header: copy.searchColumns.searchedAt,
      cell: (search) => formatDateTime(search.createdAt),
    },
  ], [copy, unknown]);

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-1">
      <AppCenterListHeader
        actions={(
          <AppCenterRefreshButton
            busy={state.status === "loading"}
            label={copy.refresh}
            onRefresh={() => setReloadToken((token) => token + 1)}
          />
        )}
        description={copy.description}
        title={(
          <span className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            {copy.title}
          </span>
        )}
      />

      {state.status === "error" ? (
        <AppCenterLoadFailure
          message={copy.loadError}
          onRetry={() => setReloadToken((token) => token + 1)}
          retryLabel={messages.retry}
        />
      ) : null}

      {result && result.failures.length > 0 ? (
        <StatusNotice tone="warning">
          {copy.inaccessible}{" "}
          {result.failures.map((failure) => copy.failureSource[failure.source]).join(", ")}
        </StatusNotice>
      ) : null}

      {state.status === "loading" && !snapshot ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-app-center-analytics-loading>
          {Array.from({ length: 3 }, (_, index) => (
            <div
              className="rounded-[var(--sdk-radius-card)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-4"
              key={index}
            >
              <span className="sr-only">{copy.loading}</span>
              <span className="block h-3 w-24 animate-pulse rounded bg-[var(--sdk-color-surface-panel-muted)]" />
              <span className="mt-2 block h-7 w-12 animate-pulse rounded bg-[var(--sdk-color-surface-panel-muted)]" />
            </div>
          ))}
        </div>
      ) : null}

      {snapshot ? (
        <>
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-[var(--sdk-color-text-primary)]">
              {copy.storeTitle}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Kpi
                label={copy.kpi.listings}
                to="/admin/applications/listings"
                value={snapshot.store.listingCount}
                unknown={unknown}
              />
              <Kpi
                label={copy.kpi.publishers}
                to="/admin/applications/publishers"
                value={snapshot.store.publisherCount}
                unknown={unknown}
              />
              <Kpi
                label={copy.kpi.pendingReviews}
                to="/admin/applications/moderation"
                value={snapshot.store.pendingReviewCount}
                unknown={unknown}
              />
            </div>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-[var(--sdk-color-text-primary)]">
              {copy.scaffoldsTitle}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Kpi
                label={copy.kpi.scaffoldsPending}
                to="/admin/applications/scaffold-reviews"
                value={snapshot.scaffoldsByStatus.PENDING_REVIEW}
                unknown={unknown}
              />
              <Kpi
                label={copy.kpi.scaffoldsTotal}
                to="/admin/applications/templates"
                value={snapshot.scaffoldsTotal}
                unknown={unknown}
              />
              <Kpi
                label={copy.kpi.scaffoldCategories}
                to="/admin/applications/scaffold-categories"
                value={snapshot.scaffoldCategoriesTotal}
                unknown={unknown}
              />
            </div>
          </section>

          <section className="rounded-[var(--sdk-radius-card)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-4">
            <h3 className="text-sm font-semibold text-[var(--sdk-color-text-primary)]">{copy.structureTitle}</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {(["DRAFT", "PENDING_REVIEW", "PUBLISHED", "REJECTED", "DISABLED"] as const).map((status) => (
                <div
                  className="flex items-center justify-between rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] px-3 py-2 text-sm"
                  key={status}
                >
                  <span className="text-[var(--sdk-color-text-secondary)]">{messages.scaffolds.statuses[status]}</span>
                  <span className="font-semibold text-[var(--sdk-color-text-primary)]">
                    {snapshot.scaffoldsByStatus[status] ?? unknown}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--sdk-color-text-primary)]">{copy.searchTitle}</h3>
              <p className="text-xs text-[var(--sdk-color-text-muted)]">{copy.searchDescription}</p>
            </div>
            <div className="grid gap-3 xl:grid-cols-2">
              <div className="rounded-[var(--sdk-radius-card)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-4">
                <h4 className="text-sm font-semibold text-[var(--sdk-color-text-primary)]">{copy.trendingTitle}</h4>
                <DataTable
                  columns={trendingColumns}
                  emptyDescription={copy.trendingEmpty}
                  emptyTitle={copy.trendingEmpty}
                  getRowId={(term, index) => `${term.term}-${index}`}
                  rows={[...snapshot.search.trendingTerms]}
                  slotProps={appCenterTableSlots()}
                />
              </div>
              <div className="rounded-[var(--sdk-radius-card)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-4">
                <h4 className="text-sm font-semibold text-[var(--sdk-color-text-primary)]">{copy.recentTitle}</h4>
                <DataTable
                  columns={recentColumns}
                  emptyDescription={copy.recentEmpty}
                  emptyTitle={copy.recentEmpty}
                  getRowId={(search, index) => `${search.queryText}-${search.createdAt ?? index}`}
                  rows={[...snapshot.search.recentSearches]}
                  slotProps={appCenterTableSlots()}
                />
              </div>
            </div>
            {snapshot.search.trendingTerms.length === 0 && snapshot.search.recentSearches.length === 0 ? (
              <p className="text-sm text-[var(--sdk-color-text-muted)]">{copy.searchEmpty}</p>
            ) : null}
          </section>

          <section className="rounded-[var(--sdk-radius-card)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-4">
            <h3 className="text-sm font-semibold text-[var(--sdk-color-text-primary)]">{copy.quickTitle}</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              <QuickLink to="/admin/applications/listings" label={copy.kpi.listings} />
              <QuickLink to="/admin/applications/moderation" label={copy.kpi.pendingReviews} />
              <QuickLink to="/admin/applications/publishers" label={copy.kpi.publishers} />
              <QuickLink to="/admin/applications/releases" label={messages.appStoreReleases.title} />
              <QuickLink to="/admin/applications/download-grants" label={messages.appStoreDownloadGrants.title} />
            </div>
          </section>
        </>
      ) : null}
    </section>
  );
}

function Kpi({
  label,
  to,
  unknown,
  value,
}: {
  label: string;
  to: string;
  unknown: string;
  value: number | undefined;
}) {
  return (
    <Link
      className="rounded-[var(--sdk-radius-card)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-4 transition-colors hover:border-[var(--sdk-color-brand-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sdk-color-border-focus)]"
      to={to}
    >
      <p className="text-xs text-[var(--sdk-color-text-muted)]">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-[var(--sdk-color-text-primary)]">
        {value === undefined ? unknown : value}
      </p>
    </Link>
  );
}

function QuickLink({ label, to }: { label: string; to: string }) {
  return (
    <Link
      className="inline-flex items-center gap-1 rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] px-3 py-1.5 text-sm text-[var(--sdk-color-text-secondary)] transition-colors hover:border-[var(--sdk-color-brand-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sdk-color-border-focus)]"
      to={to}
    >
      {label}
      <ArrowRight className="h-3.5 w-3.5" />
    </Link>
  );
}
