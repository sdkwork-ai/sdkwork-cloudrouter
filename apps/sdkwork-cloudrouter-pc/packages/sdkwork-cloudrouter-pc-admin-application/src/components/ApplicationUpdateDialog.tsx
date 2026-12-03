import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  ExternalLink,
  Gauge,
  History,
  Layers3,
  Monitor,
  Package,
  Plus,
  RefreshCw,
  Rocket,
  Settings2,
  Smartphone,
  Trash2,
} from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  LoadingBlock,
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  StatusBadge,
  StatusNotice,
  type DataTableColumn,
  type StatusBadgeVariant,
} from "@sdkwork/ui-pc-react";

import {
  AppUpdateDeleteTargetDialog,
  AppUpdatePublishDialog,
  AppUpdateRolloutDialog,
  AppUpdateTargetDialog,
} from "./ApplicationUpdateDialogs";
import type { AppUpdateMessages } from "../types/app-update-target-messages";
import type {
  AppUpdateAppSummary,
  AppUpdatePlatform,
  AppUpdateSurface,
  AppUpdateTargetPage,
  AppUpdateTargetRecord,
} from "../types/app-update-target";
import {
  APP_UPDATE_MANDATORY_PLATFORMS,
  APP_UPDATE_SURFACE_DEFINITIONS,
  appUpdateArchitecturesFor,
  appUpdateDefaultArchitecture,
  appUpdateTargetKey,
  isAppUpdateMandatoryPlatform,
  resolveAppUpdateSurface,
} from "../types/app-update-target";
import {
  emptyPublishDraft,
  emptyTargetDraft,
  getAppUpdateService,
  rolloutDraftFrom,
  targetDraftFrom,
  type AppUpdateService,
} from "../services/app-update-target";
import { appUpdateFailureText, openUpdateExternal } from "../services/app-update-feedback";

/** The deploy application one update dialog is opened for. */
export interface AppUpdateDialogApp {
  id: string;
  name: string;
  kind?: string;
}

type DialogState =
  | { kind: "none" }
  | { kind: "add-target"; surface: AppUpdateSurface }
  | { architecture: string; kind: "configure"; platform: AppUpdatePlatform; target?: AppUpdateTargetRecord }
  | { kind: "publish"; target: AppUpdateTargetRecord }
  | { kind: "rollout"; target: AppUpdateTargetRecord }
  | { kind: "delete"; target: AppUpdateTargetRecord };

interface Notice {
  tone: "success" | "danger" | "warning";
  text: string;
}

type LoadState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { error: unknown; status: "error" }
  | { status: "ready"; value: T };

/**
 * Application update & distribution dialog.
 *
 * One deploy application's update ledger: its platform matrix, its append-only
 * platform matrix and coverage facts. The deploy list opens it from the row's
 * update command, so an operator maintains the application they are looking at
 * instead of switching a page-level view. Its release records live in their own
 * drawer, opened from the toolbar here or from the row's configuration menu.
 */
export function ApplicationUpdateDialog({
  app,
  messages,
  onClose,
  onOpenReleases,
  open,
  service,
}: {
  app: AppUpdateDialogApp;
  messages: AppUpdateMessages;
  onClose: () => void;
  onOpenReleases: () => void;
  open: boolean;
  service?: AppUpdateService;
}) {
  return (
    <Modal onOpenChange={(next) => { if (!next) onClose(); }} open={open}>
      <ModalContent align="top" size="xl">
        <ModalHeader>
          <ModalTitle className="flex flex-wrap items-center gap-2">
            <span className="min-w-0 truncate">{app.name}</span>
            {app.kind ? <Badge variant="outline">{app.kind}</Badge> : null}
          </ModalTitle>
          <ModalDescription>{messages.subtitle}</ModalDescription>
        </ModalHeader>
        <ModalBody className="max-h-[calc(min(88vh,56rem)-9rem)] space-y-4 overflow-y-auto">
          {open ? (
            <ApplicationUpdatePanel
              appId={app.id}
              messages={messages}
              onOpenReleases={onOpenReleases}
              service={service}
            />
          ) : null}
        </ModalBody>
      </ModalContent>
    </Modal>
  );
}

/* -------------------------------- workbench -------------------------------- */

function ApplicationUpdatePanel({
  appId,
  messages,
  onOpenReleases,
  service,
}: {
  appId: string;
  messages: AppUpdateMessages;
  onOpenReleases: () => void;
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
  const [targetState, setTargetState] = useState<LoadState<AppUpdateTargetPage>>({
    status: "loading",
  });
  const [summaryState, setSummaryState] = useState<LoadState<AppUpdateAppSummary>>({
    status: "loading",
  });
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<DialogState>({ kind: "none" });
  const [dialogError, setDialogError] = useState<string>();
  const [notice, setNotice] = useState<Notice>();

  useEffect(() => {
    let cancelled = false;
    setTargetState({ status: "loading" });
    void resolveService()
      .listTargets(appId)
      .then((page) => {
        if (!cancelled) {
          setTargetState({ status: "ready", value: page });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setTargetState({ error, status: "error" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [appId, reloadToken, resolveService]);

  useEffect(() => {
    let cancelled = false;
    setSummaryState({ status: "loading" });
    void resolveService()
      .retrieveSummary(appId)
      .then((summary) => {
        if (!cancelled) {
          setSummaryState({ status: "ready", value: summary });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setSummaryState({ error, status: "error" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [appId, reloadToken, resolveService]);

  const targets = targetState.status === "ready" ? targetState.value.items : [];
  const summary = summaryState.status === "ready" ? summaryState.value : undefined;
  const missingPlatforms = useMemo(
    () => (summary ? [...summary.missingPlatforms] : localMissingPlatforms(targets)),
    [summary, targets],
  );

  const openDialog = (next: DialogState) => {
    setDialogError(undefined);
    setDialog(next);
  };

  const closeDialog = () => {
    if (busy) {
      return;
    }
    setDialogError(undefined);
    setDialog({ kind: "none" });
  };

  const runMutation = async (action: () => Promise<unknown>, successText: string) => {
    if (busy) {
      return;
    }
    setBusy(true);
    setDialogError(undefined);
    setNotice(undefined);
    try {
      await action();
      setNotice({ text: successText, tone: "success" });
      setDialog({ kind: "none" });
      setReloadToken((token) => token + 1);
    } catch (error: unknown) {
      const text = appUpdateFailureText(copy, error);
      setDialogError(text);
      setNotice({ text, tone: "danger" });
    } finally {
      setBusy(false);
    }
  };

  const saveTarget = (
    platform: AppUpdatePlatform,
    architecture: string,
    input: Parameters<AppUpdateService["saveTarget"]>[3],
  ) => {
    void runMutation(
      () => resolveService().saveTarget(
        appId,
        platform,
        architecture as AppUpdateTargetRecord["architecture"],
        input,
      ),
      copy.notices.saved,
    );
  };

  const publishRelease = (
    target: AppUpdateTargetRecord,
    input: Parameters<AppUpdateService["publishRelease"]>[3],
  ) => {
    void runMutation(
      () => resolveService().publishRelease(
        appId,
        target.platform,
        target.architecture,
        input,
      ),
      copy.notices.published,
    );
  };

  const updateRollout = (
    target: AppUpdateTargetRecord,
    input: Parameters<AppUpdateService["updateRollout"]>[3],
  ) => {
    void runMutation(
      () => resolveService().updateRollout(
        appId,
        target.platform,
        target.architecture,
        input,
      ),
      copy.notices.rolloutUpdated,
    );
  };

  const deleteTarget = (target: AppUpdateTargetRecord) => {
    void runMutation(
      () => resolveService().deleteTarget(appId, target.platform, target.architecture),
      copy.notices.deleted,
    );
  };

  const published = targets.filter((target) => target.publishedAt !== undefined).length;
  const comingSoonCount = targets.filter((target) => target.comingSoon).length;
  const coveredPlatforms = APP_UPDATE_MANDATORY_PLATFORMS.length - missingPlatforms.length;
  const targetError = targetState.status === "error" ? targetState.error : undefined;

  return (
    <div className="space-y-4" data-application-update-workspace>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2" data-application-update-summary>
          <Badge variant="secondary">
            {copy.overview.targets} {targets.length}
          </Badge>
          <Badge variant="secondary">
            {copy.overview.published} {published}
          </Badge>
          {comingSoonCount > 0 ? (
            <Badge variant="warning">
              {copy.status.comingSoon} {comingSoonCount}
            </Badge>
          ) : null}
          <Badge variant={missingPlatforms.length > 0 ? "warning" : "success"}>
            {copy.overview.coverage} {coveredPlatforms}/{APP_UPDATE_MANDATORY_PLATFORMS.length}
          </Badge>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={onOpenReleases}
            size="sm"
            type="button"
            variant="outline"
          >
            <History className="h-3.5 w-3.5" />
            {copy.actions.releases}
          </Button>
          <Button
            disabled={targetState.status === "loading"}
            onClick={() => setReloadToken((token) => token + 1)}
            size="sm"
            type="button"
            variant="outline"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${targetState.status === "loading" ? "animate-spin" : ""}`}
            />
            {copy.refresh}
          </Button>
        </div>
      </div>

      {notice ? <StatusNotice tone={notice.tone}>{notice.text}</StatusNotice> : null}

      <div className="space-y-4">
        {targetError !== undefined ? (
          <StatusNotice tone="danger">
            <span className="flex flex-wrap items-center gap-3">
              <span>{appUpdateFailureText(copy, targetError)}</span>
              <Button onClick={() => setReloadToken((token) => token + 1)} size="sm" type="button" variant="outline">
                {copy.retry}
              </Button>
            </span>
          </StatusNotice>
        ) : null}

        {targetState.status === "loading" ? (
          <LoadingBlock label={copy.title} />
        ) : (
          <TargetsPanel
            busy={busy}
            copy={copy}
            missingPlatforms={missingPlatforms}
            onAddTarget={(surface) => openDialog({ kind: "add-target", surface })}
            onConfigure={(target) => openDialog({
              architecture: target.architecture,
              kind: "configure",
              platform: target.platform,
              target,
            })}
            onDelete={(target) => openDialog({ kind: "delete", target })}
            onDownload={(url) => openUpdateExternal(url)}
            onPublish={(target) => openDialog({ kind: "publish", target })}
            onRollout={(target) => openDialog({ kind: "rollout", target })}
            targets={targets}
          />
        )}
      </div>

      <AddTargetDialog
        copy={copy}
        onClose={() => setDialog({ kind: "none" })}
        onSubmit={(platform, architecture) => openDialog({
          architecture,
          kind: "configure",
          platform,
        })}
        open={dialog.kind === "add-target"}
        surface={dialog.kind === "add-target" ? dialog.surface : undefined}
        targets={targets}
      />

      <AppUpdateTargetDialog
        architecture={dialog.kind === "configure" ? dialog.architecture : ""}
        busy={busy}
        error={dialogError}
        initial={dialog.kind === "configure"
          ? (dialog.target ? targetDraftFrom(dialog.target) : emptyTargetDraft(dialog.platform))
          : undefined}
        messages={copy}
        onClose={closeDialog}
        onSubmit={(draft) => {
          if (dialog.kind === "configure") {
            saveTarget(dialog.platform, dialog.architecture, draft);
          }
        }}
        open={dialog.kind === "configure"}
        platform={dialog.kind === "configure" ? dialog.platform : "generic"}
      />

      <AppUpdatePublishDialog
        allowedChannels={dialog.kind === "publish" ? dialog.target.allowedChannels : []}
        busy={busy}
        currentVersion={dialog.kind === "publish" ? dialog.target.currentVersion : undefined}
        deliveryKind={dialog.kind === "publish" ? dialog.target.deliveryKind : "unclassified"}
        error={dialogError}
        initial={dialog.kind === "publish" ? emptyPublishDraft(dialog.target) : undefined}
        messages={copy}
        onClose={closeDialog}
        onSubmit={(draft) => {
          if (dialog.kind === "publish") {
            publishRelease(dialog.target, draft);
          }
        }}
        open={dialog.kind === "publish"}
      />

      <AppUpdateRolloutDialog
        busy={busy}
        error={dialogError}
        initial={dialog.kind === "rollout" ? rolloutDraftFrom(dialog.target) : undefined}
        messages={copy}
        onClose={closeDialog}
        onSubmit={(draft) => {
          if (dialog.kind === "rollout") {
            updateRollout(dialog.target, draft);
          }
        }}
        open={dialog.kind === "rollout"}
      />

      <AppUpdateDeleteTargetDialog
        busy={busy}
        error={dialogError}
        messages={copy}
        onClose={closeDialog}
        onConfirm={() => {
          if (dialog.kind === "delete") {
            deleteTarget(dialog.target);
          }
        }}
        open={dialog.kind === "delete"}
        targetLabel={dialog.kind === "delete"
          ? `${copy.platforms[dialog.target.platform]} · ${dialog.target.architecture}`
          : ""}
      />
    </div>
  );
}

/* --------------------------------- targets -------------------------------- */

function TargetsPanel({
  busy,
  copy,
  missingPlatforms,
  onAddTarget,
  onConfigure,
  onDelete,
  onDownload,
  onPublish,
  onRollout,
  targets,
}: {
  busy: boolean;
  copy: AppUpdateMessages;
  missingPlatforms: readonly AppUpdatePlatform[];
  onAddTarget: (surface: AppUpdateSurface) => void;
  onConfigure: (target: AppUpdateTargetRecord) => void;
  onDelete: (target: AppUpdateTargetRecord) => void;
  onDownload: (url: string) => void;
  onPublish: (target: AppUpdateTargetRecord) => void;
  onRollout: (target: AppUpdateTargetRecord) => void;
  targets: readonly AppUpdateTargetRecord[];
}) {
  return (
    <div className="space-y-4">
      {missingPlatforms.length > 0 ? (
        <StatusNotice tone="warning">
          <span className="flex flex-wrap items-center gap-2">
            <strong>{copy.overview.missingPlatforms}:</strong>
            <span>{missingPlatforms.map((platform) => copy.platforms[platform]).join(" · ")}</span>
          </span>
          <span className="mt-1 block text-xs">{copy.overview.missingPlatformsHint}</span>
        </StatusNotice>
      ) : null}

      {APP_UPDATE_SURFACE_DEFINITIONS.map((surface) => (
        <SurfaceSection
          busy={busy}
          copy={copy}
          key={surface.id}
          onAddTarget={() => onAddTarget(surface.id)}
          onConfigure={onConfigure}
          onDelete={onDelete}
          onDownload={onDownload}
          onPublish={onPublish}
          onRollout={onRollout}
          surface={surface.id}
          targets={targets.filter(
            (target) => resolveAppUpdateSurface(target.platform) === surface.id,
          )}
        />
      ))}

    </div>
  );
}

function SurfaceSection({
  busy,
  copy,
  onAddTarget,
  onConfigure,
  onDelete,
  onDownload,
  onPublish,
  onRollout,
  surface,
  targets,
}: {
  busy: boolean;
  copy: AppUpdateMessages;
  onAddTarget: () => void;
  onConfigure: (target: AppUpdateTargetRecord) => void;
  onDelete: (target: AppUpdateTargetRecord) => void;
  onDownload: (url: string) => void;
  onPublish: (target: AppUpdateTargetRecord) => void;
  onRollout: (target: AppUpdateTargetRecord) => void;
  surface: AppUpdateSurface;
  targets: readonly AppUpdateTargetRecord[];
}) {
  const columns = useMemo<DataTableColumn<AppUpdateTargetRecord>[]>(() => [
    {
      cell: (target) => (
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-sm font-medium text-[var(--sdk-color-text-primary)]">
            <PlatformIcon platform={target.platform} surface={surface} />
            {copy.platforms[target.platform]} · {copy.architectures[target.architecture]}
          </div>
          <div className="truncate text-[11px] text-[var(--sdk-color-text-muted)]">
            {target.label || `${target.platform}/${target.architecture}`}
          </div>
        </div>
      ),
      header: copy.columns.target,
      id: "target",
      width: 210,
    },
    {
      cell: (target) => (
        <div className="min-w-0">
          <div className="truncate text-sm text-[var(--sdk-color-text-primary)]">
            {copy.deliveryKinds[target.deliveryKind]}
          </div>
          <div className="truncate text-[11px] text-[var(--sdk-color-text-muted)]">
            {copy.standards[target.updateStandard]}
            {" · "}
            {copy.providers[target.provider]}
          </div>
        </div>
      ),
      header: copy.columns.delivery,
      id: "delivery",
      width: 190,
    },
    {
      cell: (target) => (
        <div className="min-w-0">
          <div className="whitespace-nowrap font-mono text-sm text-[var(--sdk-color-text-primary)]">
            {target.currentVersion || "—"}
          </div>
          <div className="truncate text-[11px] text-[var(--sdk-color-text-muted)]">
            {target.versionCode ? `#${target.versionCode}` : copy.channels[target.channel]}
          </div>
        </div>
      ),
      header: copy.columns.version,
      id: "version",
      width: 150,
    },
    {
      cell: (target) => <RolloutCell copy={copy} target={target} />,
      header: copy.columns.rollout,
      id: "rollout",
      width: 150,
    },
    {
      cell: (target) => <PolicyCell copy={copy} target={target} />,
      header: copy.columns.policy,
      id: "policy",
      width: 190,
    },
    {
      cell: (target) => <TargetStatusCell copy={copy} target={target} />,
      header: copy.columns.status,
      id: "status",
      width: 130,
    },
    {
      cell: (target) => {
        const url = target.downloadUrl;
        const storeUrl = target.storeUrl;
        return (
          <div className="flex items-center justify-end gap-1">
            {storeUrl && !target.comingSoon ? (
              <Button
                aria-label={`${copy.actions.openStore} ${target.platform}/${target.architecture}`}
                disabled={busy}
                onClick={() => onDownload(storeUrl)}
                size="sm"
                title={copy.hints.storeDelivery}
                type="button"
                variant="ghost"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            ) : null}
            {url && !target.comingSoon ? (
              <Button
                aria-label={`${copy.actions.download} ${target.platform}/${target.architecture}`}
                disabled={busy}
                onClick={() => onDownload(url)}
                size="sm"
                title={copy.hints.download}
                type="button"
                variant="ghost"
              >
                <Download className="h-3.5 w-3.5" />
              </Button>
            ) : null}
            <Button
              aria-label={`${copy.actions.publish} ${target.platform}/${target.architecture}`}
              disabled={busy || target.comingSoon}
              onClick={() => onPublish(target)}
              size="sm"
              title={copy.actions.publish}
              type="button"
              variant="ghost"
            >
              <Rocket className="h-3.5 w-3.5" />
            </Button>
            <Button
              aria-label={`${copy.actions.rollout} ${target.platform}/${target.architecture}`}
              disabled={busy || target.comingSoon}
              onClick={() => onRollout(target)}
              size="sm"
              title={copy.actions.rollout}
              type="button"
              variant="ghost"
            >
              <Gauge className="h-3.5 w-3.5" />
            </Button>
            <Button
              aria-label={`${copy.actions.configure} ${target.platform}/${target.architecture}`}
              disabled={busy}
              onClick={() => onConfigure(target)}
              size="sm"
              title={copy.actions.configure}
              type="button"
              variant="ghost"
            >
              <Settings2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              aria-label={`${copy.actions.deleteTarget} ${target.platform}/${target.architecture}`}
              disabled={busy}
              onClick={() => onDelete(target)}
              size="sm"
              title={copy.actions.deleteTarget}
              type="button"
              variant="ghost"
            >
              <Trash2 className="h-3.5 w-3.5 text-[var(--sdk-color-state-danger)]" />
            </Button>
          </div>
        );
      },
      align: "right",
      header: copy.columns.actions,
      id: "actions",
      width: 180,
    },
  ], [busy, copy, onConfigure, onDelete, onDownload, onPublish, onRollout, surface]);

  return (
    <section
      className="space-y-3 rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-4"
      data-update-surface={surface}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--sdk-color-text-primary)]">
            <Layers3 className="h-4 w-4" />
            {copy.surfaces[surface]}
          </h3>
          <p className="text-sm text-[var(--sdk-color-text-muted)]">
            {surfaceHint(copy, surface)}
          </p>
        </div>
        <Button disabled={busy} onClick={onAddTarget} size="sm" type="button" variant="outline">
          <Plus className="h-3.5 w-3.5" />
          {copy.actions.addTarget}
        </Button>
      </div>
      <DataTable
        columns={columns}
        density="compact"
        emptyDescription={copy.emptyDescription}
        emptyTitle={copy.emptyTitle}
        getRowId={(target) => appUpdateTargetKey(target.platform, target.architecture)}
        rows={[...targets]}
        stickyHeader
      />
    </section>
  );
}

function RolloutCell({
  copy,
  target,
}: {
  copy: AppUpdateMessages;
  target: AppUpdateTargetRecord;
}) {
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="text-sm tabular-nums text-[var(--sdk-color-text-secondary)]">
        {target.rolloutPercentage}%
      </span>
      {target.rolloutState === "active" ? null : (
        <StatusBadge
          label={copy.rolloutStates[target.rolloutState]}
          status={target.rolloutState}
          variant={target.rolloutState === "paused" ? "warning" : "danger"}
        />
      )}
    </div>
  );
}

function PolicyCell({
  copy,
  target,
}: {
  copy: AppUpdateMessages;
  target: AppUpdateTargetRecord;
}) {
  const flags = [
    target.forceUpdate ? copy.fields.forceUpdate : null,
    target.allowPrerelease ? copy.fields.allowPrerelease : null,
    target.allowDowngrade ? copy.fields.allowDowngrade : null,
  ].filter(Boolean);
  return (
    <div className="flex flex-col gap-0.5">
      <span className="truncate text-[11px] text-[var(--sdk-color-text-muted)]">
        {copy.channels[target.channel]} · {target.checkIntervalMinutes} min
      </span>
      <span className="truncate text-[11px] text-[var(--sdk-color-text-secondary)]">
        {flags.length > 0 ? flags.join(" · ") : "—"}
      </span>
      {target.minimumSupportedVersion ? (
        <span className="truncate font-mono text-[11px] text-[var(--sdk-color-text-muted)]">
          ≥ {target.minimumSupportedVersion}
        </span>
      ) : null}
    </div>
  );
}

function TargetStatusCell({
  copy,
  target,
}: {
  copy: AppUpdateMessages;
  target: AppUpdateTargetRecord;
}) {
  const [label, variant] = targetStatus(copy, target);
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <StatusBadge
        className="whitespace-nowrap"
        label={label}
        status={
          target.comingSoon
            ? "coming_soon"
            : target.supported
              ? (target.enabled ? "active" : "disabled")
              : "unsupported"
        }
        variant={variant}
      />
      {target.comingSoon && target.comingSoonNote ? (
        <span
          className="line-clamp-2 text-[11px] leading-4 text-[var(--sdk-color-text-muted)]"
          title={target.comingSoonNote}
        >
          {target.comingSoonNote}
        </span>
      ) : null}
    </div>
  );
}

function targetStatus(
  copy: AppUpdateMessages,
  target: AppUpdateTargetRecord,
): [string, StatusBadgeVariant] {
  if (!target.supported) {
    return [copy.status.unsupported, "secondary"];
  }
  if (target.comingSoon) {
    return [copy.status.comingSoon, "warning"];
  }
  if (!target.enabled) {
    return [copy.status.disabled, "secondary"];
  }
  if (target.publishedAt) {
    return [copy.status.published, "success"];
  }
  return [copy.status.draft, "warning"];
}


/* -------------------------------- add target ------------------------------- */

function AddTargetDialog({
  copy,
  onClose,
  onSubmit,
  open,
  surface,
  targets,
}: {
  copy: AppUpdateMessages;
  onClose: () => void;
  onSubmit: (platform: AppUpdatePlatform, architecture: string) => void;
  open: boolean;
  surface?: AppUpdateSurface | undefined;
  targets: readonly AppUpdateTargetRecord[];
}) {
  const platforms = useMemo(() => {
    const definition = APP_UPDATE_SURFACE_DEFINITIONS.find((entry) => entry.id === surface);
    return definition?.platforms ?? [];
  }, [surface]);
  const [platform, setPlatform] = useState<AppUpdatePlatform>(platforms[0] ?? "generic");
  const architectures = appUpdateArchitecturesFor(platform);
  const [architecture, setArchitecture] = useState<string>("");

  useEffect(() => {
    if (!open) {
      return;
    }
    const nextPlatform = platforms[0] ?? "generic";
    setPlatform(nextPlatform);
    setArchitecture(appUpdateDefaultArchitecture(nextPlatform));
  }, [open, platforms]);

  useEffect(() => {
    setArchitecture(appUpdateDefaultArchitecture(platform));
  }, [platform]);

  const usedKeys = new Set(
    targets.map((target) => appUpdateTargetKey(target.platform, target.architecture)),
  );
  const suggestion = architectures.find(
    (candidate) => !usedKeys.has(appUpdateTargetKey(platform, candidate)),
  );

  return (
    <Modal onOpenChange={(next) => { if (!next) onClose(); }} open={open}>
      <ModalContent align="top" size="md">
        <ModalHeader>
          <ModalTitle>{copy.actions.addTarget}</ModalTitle>
          <ModalDescription>{copy.descriptions.configure}</ModalDescription>
        </ModalHeader>
        <ModalBody className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="block text-xs font-medium text-[var(--sdk-color-text-primary)]">
                {copy.fields.platform}
              </span>
              <select
                className="h-9 w-full rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] px-3 text-sm text-[var(--sdk-color-text-primary)]"
                onChange={(event) => setPlatform(event.target.value as AppUpdatePlatform)}
                value={platform}
              >
                {platforms.map((candidate) => (
                  <option key={candidate} value={candidate}>{copy.platforms[candidate]}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="block text-xs font-medium text-[var(--sdk-color-text-primary)]">
                {copy.fields.architecture}
              </span>
              <select
                className="h-9 w-full rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] px-3 text-sm text-[var(--sdk-color-text-primary)]"
                onChange={(event) => setArchitecture(event.target.value)}
                value={architecture}
              >
                {architectures.map((candidate) => (
                  <option
                    disabled={usedKeys.has(appUpdateTargetKey(platform, candidate))}
                    key={candidate}
                    value={candidate}
                  >
                    {copy.architectures[candidate]}
                    {usedKeys.has(appUpdateTargetKey(platform, candidate)) ? " · ✓" : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="text-xs text-[var(--sdk-color-text-muted)]">{copy.hints.configure}</p>
          {suggestion === undefined ? (
            <StatusNotice tone="warning">{copy.overview.missingPlatformsHint}</StatusNotice>
          ) : null}
        </ModalBody>
        <ModalFooter>
          <Button onClick={onClose} type="button" variant="secondary">
            {copy.actions.cancel}
          </Button>
          <Button
            disabled={architectures.length === 0 || !architecture}
            onClick={() => onSubmit(platform, architecture)}
            type="button"
          >
            <Plus className="h-4 w-4" />
            {copy.actions.configure}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* --------------------------------- helpers -------------------------------- */

function PlatformIcon({
  platform,
  surface,
}: {
  platform: AppUpdatePlatform;
  surface: AppUpdateSurface;
}) {
  if (surface === "container") {
    return <Package aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />;
  }
  if (platform === "android" || platform === "ios" || platform === "harmonyos") {
    return <Smartphone aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />;
  }
  if (surface === "generic") {
    return <Layers3 aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />;
  }
  return <Monitor aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />;
}

function surfaceHint(copy: AppUpdateMessages, surface: AppUpdateSurface): string {
  switch (surface) {
    case "desktop":
      return copy.hints.installerDelivery;
    case "mobile":
      return copy.hints.storeDelivery;
    case "container":
      return copy.hints.containerDelivery;
    default:
      return copy.hints.miniProgram;
  }
}

function localMissingPlatforms(
  targets: readonly AppUpdateTargetRecord[],
): AppUpdatePlatform[] {
  const covered = new Set(
    targets.filter((target) => target.supported).map((target) => target.platform),
  );
  return APP_UPDATE_MANDATORY_PLATFORMS.filter((platform) => !covered.has(platform));
}
