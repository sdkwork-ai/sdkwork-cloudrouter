import { useEffect, useMemo, useState } from "react";
import {
  Button,
  DataTable,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StatusNotice,
  StatusBadge,
  type DataTableColumn,
} from "@sdkwork/ui-pc-react";

import {
  AppCenterCursorFooter,
  AppCenterListHeader,
  AppCenterLoadFailure,
  AppCenterRefreshButton,
  appCenterTableSlots,
  cursorCountText,
} from "./AppCenterListShell";
import { AppOperatorReasonDrawer } from "./AppOperatorReasonDrawer";
import { AppReleaseArtifactsDrawer } from "./AppReleaseArtifactsDrawer";
import { AppReleaseRolloutDrawer } from "./AppReleaseRolloutDrawer";
import type { ApplicationCatalogMessages } from "../i18n";
import { formatDateTime } from "../services/format";
import {
  getAppStoreReleaseService,
  isAppStoreReleaseForbidden,
  isAppStoreReleaseUnavailable,
} from "../services/appstore-releases";
import type { AppStoreRelease, AppStoreReleaseService } from "../types/appstore-releases";

const RELEASE_STATUSES = ["draft", "submitted", "approved", "published", "retired"] as const;

export interface AppReleasesPanelProps {
  messages: ApplicationCatalogMessages;
  service?: AppStoreReleaseService;
}

type LoadState =
  | { status: "loading"; items: readonly AppStoreRelease[] }
  | { status: "ready"; items: readonly AppStoreRelease[] }
  | { status: "error"; items: readonly AppStoreRelease[]; error: unknown };

/**
 * App Store release operations inside the App Center.
 *
 * This is the operator's control surface over what the store ships: every
 * management state is listed (the publisher app-api hides unpublished versions
 * from non-publishers), a published version can be retired, and its rollout can be
 * staged, resumed, or paused. Each installer row also offers the operator's own
 * download so packaging defects can be reproduced without asking the publisher.
 */
export function AppReleasesPanel({ messages, service: injectedService }: AppReleasesPanelProps) {
  const copy = messages.appStoreReleases;
  const service = useMemo(
    () => injectedService ?? getAppStoreReleaseService(),
    [injectedService],
  );
  const [state, setState] = useState<LoadState>({ status: "loading", items: [] });
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [nextCursor, setNextCursor] = useState<string>();
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [notice, setNotice] = useState<string>();
  const [artifactsTarget, setArtifactsTarget] = useState<AppStoreRelease>();
  const [retireTarget, setRetireTarget] = useState<AppStoreRelease>();
  const [rolloutTarget, setRolloutTarget] = useState<AppStoreRelease>();

  const refresh = () => setReloadToken((token) => token + 1);

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading", items: [] });
    setNextCursor(undefined);
    setHasMore(false);
    void service
      .listReleases({
        ...(statusFilter ? { releaseStatus: statusFilter } : {}),
        ...(search.trim() ? { q: search.trim() } : {}),
        pageSize: 50,
      })
      .then(
        (page) => {
          if (!cancelled) {
            setState({ status: "ready", items: page.items });
            setNextCursor(page.nextCursor);
            setHasMore(page.hasMore);
          }
        },
        (error: unknown) => {
          if (!cancelled) {
            setState({ status: "error", items: [], error });
          }
        },
      );
    return () => {
      cancelled = true;
    };
  }, [reloadToken, service, statusFilter, search]);

  const loadMore = async () => {
    if (!nextCursor || loadingMore) {
      return;
    }
    setLoadingMore(true);
    try {
      const page = await service.listReleases({
        ...(statusFilter ? { releaseStatus: statusFilter } : {}),
        ...(search.trim() ? { q: search.trim() } : {}),
        cursor: nextCursor,
        pageSize: 50,
      });
      setState((current) => ({ status: "ready", items: [...current.items, ...page.items] }));
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch (error) {
      setState((current) => ({ ...current, status: "error", error }));
    } finally {
      setLoadingMore(false);
    }
  };

  const columns = useMemo<DataTableColumn<AppStoreRelease>[]>(() => [
    {
      id: "version",
      header: copy.columns.version,
      cell: (release) => (
        <div className="min-w-0">
          <div className="truncate font-medium text-[var(--sdk-color-text-primary)]">
            {release.versionName || release.releaseNo}
          </div>
          <div className="truncate font-mono text-[11px] text-[var(--sdk-color-text-muted)]">
            {release.releaseNo}
          </div>
        </div>
      ),
    },
    {
      id: "versionCode",
      header: copy.columns.versionCode,
      cell: (release) => <span className="font-mono text-[11px]">{release.versionCode || "—"}</span>,
    },
    {
      id: "status",
      header: copy.columns.status,
      cell: (release) => (
        <StatusBadge
          label={releaseStatusLabel(release.releaseStatus, copy)}
          status={release.releaseStatus}
          variant={releaseStatusVariant(release.releaseStatus)}
        />
      ),
    },
    {
      id: "rollout",
      header: copy.actions.rollout,
      cell: (release) => rolloutSummary(release, copy),
    },
    {
      id: "listing",
      header: copy.columns.listing,
      cell: (release) => (
        <span className="truncate font-mono text-[11px] text-[var(--sdk-color-text-muted)]">
          {release.listingId || "—"}
        </span>
      ),
    },
    {
      id: "updatedAt",
      header: copy.columns.updatedAt,
      cell: (release) => formatDateTime(release.updatedAt ?? release.publishedAt),
    },
  ], [copy]);

  const busy = state.status === "loading";

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-3" data-app-center-panel="releases">
      <AppCenterListHeader
        actions={(
          <AppCenterRefreshButton busy={busy} label={copy.refresh} onRefresh={refresh} />
        )}
        description={copy.description}
        title={copy.title}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Select
          onValueChange={(value) => {
            setStatusFilter(value === "all" ? "" : value);
          }}
          value={statusFilter || "all"}
        >
          <SelectTrigger aria-label={copy.filterStatus} className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{copy.filterStatusAll}</SelectItem>
            {RELEASE_STATUSES.map((option) => (
              <SelectItem key={option} value={option}>
                {releaseStatusLabel(option, copy)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          aria-label={copy.search}
          className="w-60"
          onChange={(event) => setSearch(event.target.value)}
          placeholder={copy.searchPlaceholder}
          value={search}
        />
      </div>

      {notice ? <StatusNotice tone="success">{notice}</StatusNotice> : null}

      {state.status === "error" ? (
        <AppCenterLoadFailure
          message={errorMessage(state.error, copy)}
          onRetry={refresh}
          retryLabel={copy.retry}
        />
      ) : null}

      <DataTable
        className="min-h-0 flex-1"
        columns={columns}
        emptyDescription={copy.emptyDescription}
        emptyTitle={copy.emptyTitle}
        footer={(
          <AppCenterCursorFooter
            countText={cursorCountText(messages, state.items.length, undefined)}
            hasMore={hasMore}
            loadMoreLabel={copy.loadMore}
            loading={loadingMore}
            loadingLabel={messages.pagination.loadingMore}
            onLoadMore={() => { void loadMore(); }}
          />
        )}
        getRowId={(release) => release.releaseId}
        loading={busy}
        loadingLabel={copy.loading}
        rowActions={(release) => (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              onClick={() => {
                setNotice(undefined);
                setArtifactsTarget(release);
              }}
              size="sm"
              type="button"
              variant="ghost"
            >
              {copy.actions.artifacts}
            </Button>
            <Button
              onClick={() => {
                setNotice(undefined);
                setRolloutTarget(release);
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              {copy.actions.rollout}
            </Button>
            <Button
              disabled={release.releaseStatus !== "published"}
              onClick={() => {
                setNotice(undefined);
                setRetireTarget(release);
              }}
              size="sm"
              type="button"
              variant="danger"
            >
              {copy.actions.retire}
            </Button>
          </div>
        )}
        rowActionsLabel={copy.columns.actions}
        rows={[...state.items]}
        slotProps={appCenterTableSlots()}
        stickyHeader
      />

      {artifactsTarget ? (
        <AppReleaseArtifactsDrawer
          messages={messages}
          onClose={() => setArtifactsTarget(undefined)}
          release={artifactsTarget}
          service={service}
        />
      ) : null}

      {retireTarget ? (
        <AppOperatorReasonDrawer
          copy={copy.retire}
          messages={messages}
          onClose={() => setRetireTarget(undefined)}
          onCompleted={(message) => {
            setNotice(message);
            refresh();
          }}
          onConfirm={(reason) => service.retireRelease(retireTarget.releaseId, reason)}
          subject={retireTarget.versionName || retireTarget.releaseNo}
        />
      ) : null}

      {rolloutTarget ? (
        <AppReleaseRolloutDrawer
          messages={messages}
          onClose={() => setRolloutTarget(undefined)}
          onSaved={() => {
            setNotice(copy.rollout.success);
            refresh();
          }}
          release={rolloutTarget}
          service={service}
        />
      ) : null}
    </section>
  );
}

function releaseStatusLabel(
  status: string,
  copy: ApplicationCatalogMessages["appStoreReleases"],
): string {
  const known = copy.statuses[status as keyof ApplicationCatalogMessages["appStoreReleases"]["statuses"]];
  return known ?? status;
}

function releaseStatusVariant(
  status: string,
): "success" | "warning" | "danger" | "default" | "secondary" {
  if (status === "published") {
    return "success";
  }
  if (status === "submitted") {
    return "warning";
  }
  if (status === "retired") {
    return "danger";
  }
  return status === "approved" ? "default" : "secondary";
}

function rolloutSummary(
  release: AppStoreRelease,
  copy: ApplicationCatalogMessages["appStoreReleases"],
): string {
  const rollout = release.rollout;
  if (!rollout) {
    return copy.rolloutSummary.none;
  }
  return copy.rolloutSummary.template
    .replace("{strategy}", rollout.rolloutStrategy)
    .replace("{target}", String(rollout.targetPercentage))
    .replace("{current}", String(rollout.currentPercentage));
}

function errorMessage(
  error: unknown,
  copy: ApplicationCatalogMessages["appStoreReleases"],
): string {
  if (isAppStoreReleaseForbidden(error)) {
    return copy.forbidden;
  }
  if (isAppStoreReleaseUnavailable(error)) {
    return copy.unavailable;
  }
  return copy.loadError;
}
