import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, History } from "lucide-react";
import {
  Badge,
  Button,
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  LoadingBlock,
  StatusBadge,
  StatusNotice,
} from "@sdkwork/ui-pc-react";

import { AppUpdateRollbackDialog } from "./ApplicationUpdateDialogs";
import type { AppUpdateMessages } from "../types/app-update-target-messages";
import type {
  AppUpdateReleasePage,
  AppUpdateReleaseRecord,
  AppUpdateTargetRecord,
} from "../types/app-update-target";
import { appUpdateTargetKey } from "../types/app-update-target";
import type { AppUpdateService } from "../services/app-update-target";
import {
  getAppUpdateService,
  mergeReleasePages,
} from "../services/app-update-target";
import { appUpdateFailureText, openUpdateExternal } from "../services/app-update-feedback";
import { formatBytes, formatDateTime } from "../services/format";

type LoadState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { error: unknown; status: "error" }
  | { status: "ready"; value: T };

/** The deploy application whose release ledger the drawer shows. */
export interface AppUpdateReleaseDrawerApp {
  id: string;
  name: string;
}

/**
 * Release ledger of one application, as a Drawer.
 *
 * Every application owns its own publication history, so the ledger is a side
 * panel of that application rather than a tab of a shared page: the operator
 * sees which target, which channel and which version was published, and can
 * withdraw a superseded version without leaving the application they are on.
 *
 * The ledger is append-only (publish is a command in the update dialog); the
 * only write offered here is a rollback, which republishes an earlier version.
 */
export function ApplicationUpdateReleasesDrawer({
  app,
  messages,
  onClose,
  open,
  service,
}: {
  app: AppUpdateReleaseDrawerApp;
  messages: AppUpdateMessages;
  onClose: () => void;
  open: boolean;
  service?: AppUpdateService;
}) {
  const copy = messages;
  const serviceRef = useRef(service);
  serviceRef.current = service;
  const resolveService = useCallback(
    () => serviceRef.current ?? getAppUpdateService(),
    [],
  );

  const [reloadToken, setReloadToken] = useState(0);
  const [targetState, setTargetState] = useState<
    LoadState<readonly AppUpdateTargetRecord[]>
  >({ status: "idle" });
  const [targetKey, setTargetKey] = useState<string>();
  const [releaseState, setReleaseState] = useState<LoadState<AppUpdateReleasePage>>({
    status: "idle",
  });
  const [loadingMore, setLoadingMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rollback, setRollback] = useState<{
    target: AppUpdateTargetRecord;
    version: string;
  }>();
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();

  useEffect(() => {
    setNotice(undefined);
    setError(undefined);
  }, [app.id, open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;
    setTargetState({ status: "loading" });
    setReleaseState({ status: "idle" });
    setTargetKey(undefined);
    void resolveService()
      .listTargets(app.id)
      .then((page) => {
        if (cancelled) {
          return;
        }
        const items = page.items;
        setTargetState({ status: "ready", value: items });
        const preferred = items.find((target) => target.publishedAt !== undefined)
          ?? items[0];
        setTargetKey(
          preferred ? appUpdateTargetKey(preferred.platform, preferred.architecture) : undefined,
        );
      })
      .catch((failure: unknown) => {
        if (!cancelled) {
          setTargetState({ error: failure, status: "error" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [app.id, open, reloadToken, resolveService]);

  const targets = targetState.status === "ready" ? targetState.value : [];
  const target = useMemo(() => {
    if (targets.length === 0) {
      return undefined;
    }
    return targets.find((candidate) => appUpdateTargetKey(
      candidate.platform,
      candidate.architecture,
    ) === targetKey) ?? targets[0];
  }, [targetKey, targets]);

  useEffect(() => {
    if (!open || !target) {
      return;
    }
    let cancelled = false;
    setReleaseState({ status: "loading" });
    void resolveService()
      .listReleases(app.id, target.platform, target.architecture, 1)
      .then((page) => {
        if (!cancelled) {
          setReleaseState({ status: "ready", value: page });
        }
      })
      .catch((failure: unknown) => {
        if (!cancelled) {
          setReleaseState({ error: failure, status: "error" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [app.id, open, reloadToken, resolveService, target]);

  const loadMore = async () => {
    if (!target || releaseState.status !== "ready" || loadingMore) {
      return;
    }
    setLoadingMore(true);
    try {
      const page = await resolveService().listReleases(
        app.id,
        target.platform,
        target.architecture,
        releaseState.value.pageInfo.page + 1,
      );
      setReleaseState({
        status: "ready",
        value: {
          items: mergeReleasePages(releaseState.value.items, page.items),
          pageInfo: page.pageInfo,
        },
      });
    } catch (failure: unknown) {
      setError(appUpdateFailureText(copy, failure));
    } finally {
      setLoadingMore(false);
    }
  };

  const submitRollback = (releaseNotes: string) => {
    if (!rollback || busy) {
      return;
    }
    setBusy(true);
    setError(undefined);
    void resolveService()
      .rollbackRelease(
        app.id,
        rollback.target.platform,
        rollback.target.architecture,
        rollback.version,
        releaseNotes,
      )
      .then(() => {
        setNotice(copy.notices.rolledBack);
        setRollback(undefined);
        setReloadToken((token) => token + 1);
      })
      .catch((failure: unknown) => {
        setError(appUpdateFailureText(copy, failure));
      })
      .finally(() => {
        setBusy(false);
      });
  };

  const releases = releaseState.status === "ready" ? releaseState.value.items : [];

  return (
    <Drawer
      onOpenChange={(next) => { if (!next) onClose(); }}
      open={open}
    >
      <DrawerContent size="xl">
        <DrawerHeader>
          <DrawerTitle>{copy.tabs.releases}</DrawerTitle>
          <DrawerDescription>
            {app.name} · {copy.releaseDrawer.description}
          </DrawerDescription>
        </DrawerHeader>
        <DrawerBody className="space-y-4" data-application-update-releases>
          {targets.length === 0 && targetState.status === "ready" ? (
            <p className="text-sm text-[var(--sdk-color-text-muted)]">{copy.releaseDrawer.empty}</p>
          ) : (
            <label className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--sdk-color-text-primary)]">
              {copy.actions.selectTarget}
              <select
                aria-label={copy.actions.selectTarget}
                className="h-9 min-w-56 rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] px-3 text-sm text-[var(--sdk-color-text-primary)]"
                onChange={(event) => setTargetKey(event.target.value)}
                value={target ? appUpdateTargetKey(target.platform, target.architecture) : ""}
              >
                {targets.map((candidate) => (
                  <option
                    key={appUpdateTargetKey(candidate.platform, candidate.architecture)}
                    value={appUpdateTargetKey(candidate.platform, candidate.architecture)}
                  >
                    {copy.platforms[candidate.platform]} · {copy.architectures[candidate.architecture]}
                    {candidate.currentVersion ? ` · ${candidate.currentVersion}` : ""}
                  </option>
                ))}
              </select>
            </label>
          )}

          {notice ? <StatusNotice tone="success">{notice}</StatusNotice> : null}
          {error ? <StatusNotice tone="danger">{error}</StatusNotice> : null}
          {target?.comingSoon ? (
            <StatusNotice tone="warning">
              {copy.hints.comingSoon}
              {target.comingSoonNote ? ` ${target.comingSoonNote}` : ""}
            </StatusNotice>
          ) : null}

          {targetState.status === "error" ? (
            <StatusNotice tone="danger">
              {appUpdateFailureText(copy, targetState.error)}
            </StatusNotice>
          ) : null}

          {releaseState.status === "error" ? (
            <StatusNotice tone="danger">
              {appUpdateFailureText(copy, releaseState.error)}
            </StatusNotice>
          ) : null}

          {releaseState.status === "loading" || targetState.status === "loading" ? (
            <LoadingBlock label={copy.tabs.releases} />
          ) : releaseState.status === "ready" ? (
            <>
              {releases.length === 0 ? (
                <p className="rounded-[var(--sdk-radius-control)] border border-dashed border-[var(--sdk-color-border-default)] px-3 py-6 text-center text-sm text-[var(--sdk-color-text-muted)]">
                  {copy.releaseDrawer.empty}
                </p>
              ) : (
                <ul className="space-y-2">
                  {releases.map((release) => (
                    <ReleaseCard
                      busy={busy}
                      comingSoon={target?.comingSoon ?? false}
                      copy={copy}
                      key={release.id}
                      onDownload={openUpdateExternal}
                      onRollback={() => {
                        if (target) {
                          setRollback({ target, version: release.version });
                        }
                      }}
                      release={release}
                    />
                  ))}
                </ul>
              )}
              {releaseState.value.pageInfo.hasMore ? (
                <div className="flex justify-end">
                  <Button
                    disabled={loadingMore}
                    onClick={() => { void loadMore(); }}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    {loadingMore ? copy.actions.loadingMore : copy.actions.loadMore}
                  </Button>
                </div>
              ) : null}
            </>
          ) : null}
        </DrawerBody>
      </DrawerContent>

      <AppUpdateRollbackDialog
        busy={busy}
        error={error}
        messages={copy}
        onClose={() => setRollback(undefined)}
        onSubmit={submitRollback}
        open={rollback !== undefined}
        version={rollback?.version ?? ""}
      />
    </Drawer>
  );
}

/**
 * One publication in the application's ledger.
 *
 * A card rather than a table row: the drawer is narrow, and a release carries
 * prose (notes), digests and two links that a seven-column table would truncate
 * into unreadability.
 */
function ReleaseCard({
  busy,
  comingSoon,
  copy,
  onDownload,
  onRollback,
  release,
}: {
  busy: boolean;
  comingSoon: boolean;
  copy: AppUpdateMessages;
  onDownload: (url: string | undefined) => void;
  onRollback: () => void;
  release: AppUpdateReleaseRecord;
}) {
  const notesUrl = release.releaseNotesUrl;
  const downloadUrl = release.downloadUrl;
  const rollbackAllowed = release.status === "superseded";
  return (
    <li
      className="space-y-2 rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-3"
      data-update-release={release.version}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-semibold text-[var(--sdk-color-text-primary)]">
            {release.version}
          </span>
          {release.versionCode ? (
            <span className="text-[11px] text-[var(--sdk-color-text-muted)]">#{release.versionCode}</span>
          ) : null}
          <Badge variant="outline">{copy.channels[release.channel]}</Badge>
          <StatusBadge
            className="whitespace-nowrap"
            label={copy.releaseStatuses[release.status]}
            status={release.status}
            variant={
              release.status === "published"
                ? "success"
                : release.status === "rolled_back"
                  ? "danger"
                  : "secondary"
            }
          />
          {release.mandatory ? (
            <Badge variant="outline">{copy.fields.mandatory}</Badge>
          ) : null}
        </div>
        <span className="text-[11px] text-[var(--sdk-color-text-muted)]">
          {formatDateTime(release.publishedAt)}
        </span>
      </div>
      <p className="whitespace-pre-line text-xs leading-5 text-[var(--sdk-color-text-secondary)]">
        {release.releaseNotes || "—"}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--sdk-color-text-muted)]">
          <span className="tabular-nums">{formatBytes(release.sizeBytes)}</span>
          <span>
            {copy.columns.rollout} {release.rolloutPercentage}%
          </span>
          {notesUrl ? (
            <button
              className="font-medium text-[var(--sdk-color-brand-primary)]"
              onClick={() => onDownload(notesUrl)}
              type="button"
            >
              {copy.actions.openReleaseNotes}
            </button>
          ) : null}
          {downloadUrl ? (
            <Button
              aria-label={`${copy.actions.download} ${release.version}`}
              disabled={busy}
              onClick={() => onDownload(downloadUrl)}
              size="sm"
              type="button"
              variant="ghost"
            >
              <Download className="h-3.5 w-3.5" />
              {copy.actions.download}
            </Button>
          ) : null}
        </div>
        <Button
          aria-label={`${copy.actions.rollback} ${release.version}`}
          disabled={busy || !rollbackAllowed || comingSoon}
          onClick={onRollback}
          size="sm"
          type="button"
          variant="outline"
        >
          <History className="h-3.5 w-3.5" />
          {copy.actions.rollback}
        </Button>
      </div>
    </li>
  );
}
