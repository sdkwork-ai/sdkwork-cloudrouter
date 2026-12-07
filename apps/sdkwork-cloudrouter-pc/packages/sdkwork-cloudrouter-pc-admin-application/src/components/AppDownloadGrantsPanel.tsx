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
  StatusBadge,
  StatusNotice,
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
import type { ApplicationCatalogMessages } from "../i18n";
import { formatDateTime } from "../services/format";
import {
  getAppStoreDownloadGrantService,
  isAppStoreReleaseForbidden,
  isAppStoreReleaseUnavailable,
} from "../services/appstore-releases";
import type {
  AppStoreDownloadGrant,
  AppStoreDownloadGrantService,
} from "../types/appstore-releases";

const GRANT_STATUSES = ["active", "consumed", "expired", "revoked"] as const;

export interface AppDownloadGrantsPanelProps {
  messages: ApplicationCatalogMessages;
  service?: AppStoreDownloadGrantService;
}

type LoadState =
  | { status: "loading"; items: readonly AppStoreDownloadGrant[] }
  | { status: "ready"; items: readonly AppStoreDownloadGrant[] }
  | { status: "error"; items: readonly AppStoreDownloadGrant[]; error: unknown };

/**
 * Download authorisation ledger of the storefront.
 *
 * Every paid or entitled installer download is backed by one grant, so this is the
 * operator's answer to "who was allowed to download this build, and is that
 * authorisation still valid". A leaked installer link is stopped by revoking its
 * grant; the revocation is recorded in the backend's operator audit ledger.
 */
export function AppDownloadGrantsPanel({
  messages,
  service: injectedService,
}: AppDownloadGrantsPanelProps) {
  const copy = messages.appStoreDownloadGrants;
  const service = useMemo(
    () => injectedService ?? getAppStoreDownloadGrantService(),
    [injectedService],
  );
  const [state, setState] = useState<LoadState>({ status: "loading", items: [] });
  const [statusFilter, setStatusFilter] = useState("");
  const [listingId, setListingId] = useState("");
  const [nextCursor, setNextCursor] = useState<string>();
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [notice, setNotice] = useState<string>();
  const [revokeTarget, setRevokeTarget] = useState<AppStoreDownloadGrant>();

  const refresh = () => setReloadToken((token) => token + 1);

  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading", items: [] });
    setNextCursor(undefined);
    setHasMore(false);
    void service
      .listGrants({
        ...(statusFilter ? { grantStatus: statusFilter } : {}),
        ...(listingId.trim() ? { listingId: listingId.trim() } : {}),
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
  }, [reloadToken, service, statusFilter, listingId]);

  const loadMore = async () => {
    if (!nextCursor || loadingMore) {
      return;
    }
    setLoadingMore(true);
    try {
      const page = await service.listGrants({
        ...(statusFilter ? { grantStatus: statusFilter } : {}),
        ...(listingId.trim() ? { listingId: listingId.trim() } : {}),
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

  const columns = useMemo<DataTableColumn<AppStoreDownloadGrant>[]>(() => [
    {
      id: "grantNo",
      header: copy.columns.grantNo,
      cell: (grant) => (
        <span className="font-mono text-[11px]">{grant.grantNo || grant.grantId}</span>
      ),
    },
    {
      id: "listing",
      header: copy.columns.listing,
      cell: (grant) => (
        <span className="font-mono text-[11px] text-[var(--sdk-color-text-muted)]">
          {grant.listingId || "—"}
        </span>
      ),
    },
    {
      id: "release",
      header: copy.columns.release,
      cell: (grant) => (
        <span className="font-mono text-[11px] text-[var(--sdk-color-text-muted)]">
          {grant.releaseId || "—"}
        </span>
      ),
    },
    {
      id: "user",
      header: copy.columns.user,
      cell: (grant) => grant.userId ?? "—",
    },
    {
      id: "status",
      header: copy.columns.status,
      cell: (grant) => (
        <StatusBadge
          label={grantStatusLabel(grant.grantStatus, copy)}
          status={grant.grantStatus}
          variant={grantStatusVariant(grant.grantStatus)}
        />
      ),
    },
    {
      id: "usage",
      header: copy.columns.usage,
      cell: (grant) => `${grant.downloadCount} / ${grant.maxDownloadCount}`,
    },
    {
      id: "expiresAt",
      header: copy.columns.expiresAt,
      cell: (grant) => formatDateTime(grant.expiresAt),
    },
  ], [copy]);

  const busy = state.status === "loading";

  return (
    <section className="flex min-h-0 flex-1 flex-col gap-3" data-app-center-panel="download-grants">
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
            {GRANT_STATUSES.map((option) => (
              <SelectItem key={option} value={option}>
                {grantStatusLabel(option, copy)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          aria-label={copy.filterListing}
          className="w-56"
          onChange={(event) => setListingId(event.target.value)}
          placeholder={copy.filterListing}
          value={listingId}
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
        getRowId={(grant) => grant.grantId}
        loading={busy}
        loadingLabel={copy.loading}
        rowActions={(grant) =>
          grant.grantStatus === "active" ? (
            <Button
              onClick={() => {
                setNotice(undefined);
                setRevokeTarget(grant);
              }}
              size="sm"
              type="button"
              variant="danger"
            >
              {copy.revoke.action}
            </Button>
          ) : (
            <span className="text-xs text-[var(--sdk-color-text-muted)]">—</span>
          )
        }
        rowActionsLabel={copy.columns.actions}
        rows={[...state.items]}
        slotProps={appCenterTableSlots()}
        stickyHeader
      />

      {revokeTarget ? (
        <AppOperatorReasonDrawer
          copy={copy.revoke}
          messages={messages}
          onClose={() => setRevokeTarget(undefined)}
          onCompleted={(message) => {
            setNotice(message);
            refresh();
          }}
          onConfirm={(reason) => service.revokeGrant(revokeTarget.grantId, reason)}
          subject={revokeTarget.grantNo || revokeTarget.grantId}
        />
      ) : null}
    </section>
  );
}

function grantStatusLabel(
  status: string,
  copy: ApplicationCatalogMessages["appStoreDownloadGrants"],
): string {
  const known = copy.statuses[status as keyof ApplicationCatalogMessages["appStoreDownloadGrants"]["statuses"]];
  return known ?? status;
}

function grantStatusVariant(
  status: string,
): "success" | "warning" | "danger" | "default" | "secondary" {
  if (status === "active") {
    return "success";
  }
  if (status === "revoked") {
    return "danger";
  }
  return "secondary";
}

function errorMessage(
  error: unknown,
  copy: ApplicationCatalogMessages["appStoreDownloadGrants"],
): string {
  if (isAppStoreReleaseForbidden(error)) {
    return copy.forbidden;
  }
  if (isAppStoreReleaseUnavailable(error)) {
    return copy.unavailable;
  }
  return copy.loadError;
}
