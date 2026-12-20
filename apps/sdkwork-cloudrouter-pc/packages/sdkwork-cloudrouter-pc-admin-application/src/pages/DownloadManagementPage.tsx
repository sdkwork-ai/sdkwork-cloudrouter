import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Boxes,
  Container,
  Download,
  Gauge,
  Globe2,
  HardDrive,
  History,
  Link2,
  Monitor,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  Settings2,
  Smartphone,
  Trash2,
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
  LoadingBlock,
  Modal,
  ModalBody,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  StatCard,
  StatusBadge,
  StatusNotice,
  Tabs,
  TabsList,
  TabsTrigger,
  type DataTableColumn,
  type StatusBadgeVariant,
} from "@sdkwork/ui-pc-react";

import {
  DownloadCardEditorDialog,
  DownloadCatalogEditorDialog,
  DownloadItemEditorDialog,
  DownloadUpdateEditorDialog,
} from "../components/DownloadCatalogDialogs";
import { useApplicationCatalogMessages } from "../i18n";
import {
  cardDraftFrom,
  cardSurface,
  catalogDraftFrom,
  classifyDownloadCatalogError,
  countDownloadInstallers,
  countEnabledUpdates,
  emptyCatalogDraft,
  getDownloadCatalogAdminService,
  isDownloadCatalogForbidden,
  itemDraftFrom,
  listDownloadPlatforms,
  updateDraftFrom,
  type DownloadCatalogAdminService,
} from "../services/download-catalog-admin";
import { templateMessage } from "../services/message-template";
import type {
  DownloadAppOption,
  DownloadCardDraft,
  DownloadCardRecord,
  DownloadCatalogDraft,
  DownloadCatalogRecord,
  DownloadCatalogStatus,
  DownloadCatalogSummaryRecord,
  DownloadChannelOption,
  DownloadItemDraft,
  DownloadItemRecord,
  DownloadReleasePage,
  DownloadReleaseRecord,
  DownloadSurfaceKind,
  DownloadUpdateDraft,
} from "../types/download-catalog";
import {
  DOWNLOAD_CATALOG_STATUSES,
  resolveDownloadSurface,
} from "../types/download-catalog";
import type { DownloadCatalogMessages } from "../types/download-catalog-messages";

const ALL_STATUSES = "__all__";

/** The App Center route that owns update & download management. */
export const DOWNLOAD_MANAGEMENT_ROUTE = "/admin/applications/downloads";

type CatalogTab = "overview" | "downloads" | "updates" | "history";

type DialogState =
  | { kind: "none" }
  | { kind: "create-catalog" }
  | { kind: "edit-catalog"; draft: DownloadCatalogDraft }
  | { kind: "create-card" }
  | { kind: "edit-card"; card: DownloadCardRecord }
  | { kind: "create-item"; card: DownloadCardRecord }
  | { kind: "edit-item"; card: DownloadCardRecord; item: DownloadItemRecord }
  | { kind: "update"; card: DownloadCardRecord; item: DownloadItemRecord }
  | { kind: "delete-card"; card: DownloadCardRecord }
  | { kind: "delete-item"; card: DownloadCardRecord; item: DownloadItemRecord }
  | { kind: "publish" };

interface Notice {
  tone: "success" | "danger" | "warning";
  text: string;
}

type ReleaseState =
  | { status: "idle" }
  | { status: "loading" }
  | { error: unknown; status: "error" }
  | {
    pageInfo: DownloadReleasePage["pageInfo"];
    releases: DownloadReleaseRecord[];
    status: "ready";
  };

/**
 * Update & download management.
 *
 * The page is the operator surface for the Deploy download catalog: one product
 * per catalog, one card per surface (PC desktop, mobile, Docker, image, mini
 * program, ...), and one installer per platform/architecture pair. Every
 * installer can carry its own update feed, and the version history tab combines
 * the current installer matrix with the linked deploy application's immutable
 * release ledger.
 *
 * The catalog list, the cards, and the installers are all server-owned. The page
 * never paginates a downloaded array or invents a client-side version history;
 * it reads the generated Deploy clients through the service seam.
 */
export function DownloadManagementPage({
  initialAppId,
  initialCatalogKey,
  onSelectCatalog,
  service,
}: {
  /**
   * Deploy application this surface is embedded for (per-application config
   * page). A newly created catalog starts linked to it; the operator can still
   * change the link in the catalog dialog before saving.
   */
  initialAppId?: string | undefined;
  initialCatalogKey?: string | undefined;
  /** Host navigation so a selected catalog survives a refresh and can be shared. */
  onSelectCatalog?: (catalogKey: string) => void;
  /** Test/extension seam. */
  service?: DownloadCatalogAdminService;
}) {
  const messages = useApplicationCatalogMessages();
  const copy = messages.downloadCatalog;
  const serviceRef = useRef(service);
  serviceRef.current = service;
  const resolveService = useCallback(
    () => serviceRef.current ?? getDownloadCatalogAdminService(),
    [],
  );

  const [catalogs, setCatalogs] = useState<DownloadCatalogSummaryRecord[]>([]);
  const [catalogsLoading, setCatalogsLoading] = useState(true);
  const [catalogsError, setCatalogsError] = useState<unknown>();
  const [selectedKey, setSelectedKey] = useState<string | undefined>(initialCatalogKey);
  const [catalog, setCatalog] = useState<DownloadCatalogRecord>();
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<unknown>();
  const [tab, setTab] = useState<CatalogTab>("overview");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<DownloadCatalogStatus | typeof ALL_STATUSES>(
    ALL_STATUSES,
  );
  const [reloadToken, setReloadToken] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>();
  const [dialog, setDialog] = useState<DialogState>({ kind: "none" });
  const [dialogError, setDialogError] = useState<string>();
  const [apps, setApps] = useState<DownloadAppOption[]>([]);
  const [appsError, setAppsError] = useState<unknown>();
  const [channels, setChannels] = useState<DownloadChannelOption[]>([]);
  const [releaseState, setReleaseState] = useState<ReleaseState>({ status: "idle" });
  const [releaseLoadingMore, setReleaseLoadingMore] = useState(false);

  useEffect(() => {
    setSelectedKey(initialCatalogKey);
  }, [initialCatalogKey]);

  useEffect(() => {
    let cancelled = false;
    setCatalogsLoading(true);
    setCatalogsError(undefined);
    void resolveService()
      .listCatalogs()
      .then((rows) => {
        if (cancelled) {
          return;
        }
        setCatalogs(rows);
        setCatalogsLoading(false);
        setSelectedKey((current) => {
          if (current && rows.some((row) => row.catalogKey === current)) {
            return current;
          }
          if (initialCatalogKey && rows.some((row) => row.catalogKey === initialCatalogKey)) {
            return initialCatalogKey;
          }
          return rows[0]?.catalogKey;
        });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setCatalogsError(error);
          setCatalogsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [initialCatalogKey, reloadToken, resolveService]);

  useEffect(() => {
    if (!selectedKey) {
      setCatalog(undefined);
      setCatalogError(undefined);
      return;
    }
    let cancelled = false;
    setCatalogLoading(true);
    setCatalogError(undefined);
    void resolveService()
      .retrieveCatalog(selectedKey)
      .then((value) => {
        if (!cancelled) {
          setCatalog(value);
          setCatalogLoading(false);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setCatalogError(error);
          setCatalogLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken, resolveService, selectedKey]);

  useEffect(() => {
    let cancelled = false;
    void resolveService()
      .listApps()
      .then((options) => {
        if (!cancelled) {
          setApps(options);
          setAppsError(undefined);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setApps([]);
          setAppsError(error);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadToken, resolveService]);

  useEffect(() => {
    if (!catalog?.appId) {
      setChannels([]);
      return;
    }
    let cancelled = false;
    void resolveService()
      .listChannels(catalog.appId)
      .then((options) => {
        if (!cancelled) {
          setChannels(options);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setChannels([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [catalog?.appId, reloadToken, resolveService]);

  useEffect(() => {
    if (tab !== "history") {
      return;
    }
    if (!catalog?.appId) {
      setReleaseState({
        pageInfo: { hasMore: false, page: 1, pageSize: 20 },
        releases: [],
        status: "ready",
      });
      return;
    }
    let cancelled = false;
    setReleaseState({ status: "loading" });
    void resolveService()
      .listReleases(catalog.appId, 1)
      .then((page) => {
        if (!cancelled) {
          setReleaseState({
            pageInfo: page.pageInfo,
            releases: [...page.items],
            status: "ready",
          });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setReleaseState({ error, status: "error" });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [catalog?.appId, reloadToken, resolveService, tab]);

  const filteredCatalogs = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return catalogs.filter((row) => {
      if (statusFilter !== ALL_STATUSES && row.status !== statusFilter) {
        return false;
      }
      if (!keyword) {
        return true;
      }
      return [row.catalogKey, row.productKey, row.productName, row.productVersion]
        .some((value) => value.toLowerCase().includes(keyword));
    });
  }, [catalogs, query, statusFilter]);

  const installerCount = countDownloadInstallers(catalog);
  const platformList = listDownloadPlatforms(catalog);
  const enabledUpdates = countEnabledUpdates(catalog);

  const selectCatalog = (catalogKey: string) => {
    setSelectedKey(catalogKey);
    onSelectCatalog?.(catalogKey);
  };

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

  const runMutation = async (
    action: () => Promise<unknown>,
    successText: string,
    after?: () => void,
  ) => {
    if (busy) {
      return;
    }
    setBusy(true);
    setDialogError(undefined);
    setNotice(undefined);
    try {
      await action();
      after?.();
      setNotice({ text: successText, tone: "success" });
      setDialog({ kind: "none" });
      setReloadToken((token) => token + 1);
    } catch (error: unknown) {
      const text = mutationErrorMessage(copy, error);
      setDialogError(text);
      setNotice({ text, tone: "danger" });
    } finally {
      setBusy(false);
    }
  };

  const saveCatalog = (draft: DownloadCatalogDraft) => {
    void runMutation(
      () => resolveService().saveCatalog(draft.catalogKey, draft),
      copy.notices.saved,
      () => selectCatalog(draft.catalogKey),
    );
  };

  const publishCatalog = () => {
    if (!catalog) {
      return;
    }
    if (catalog.cards.length === 0 || installerCount === 0) {
      setDialog({ kind: "none" });
      setNotice({ text: copy.notices.publishNeedsContent, tone: "warning" });
      return;
    }
    const missingSource = catalog.cards.some((card) =>
      card.items.some((item) => !item.disabled && !itemHasDownloadSource(item)));
    if (missingSource) {
      setDialog({ kind: "none" });
      setNotice({ text: copy.notices.publishNeedsSource, tone: "warning" });
      return;
    }
    void runMutation(
      () => resolveService().publishCatalog(catalog.catalogKey),
      copy.notices.published,
    );
  };

  const saveCard = (draft: DownloadCardDraft) => {
    if (!catalog) {
      return;
    }
    void runMutation(
      () => resolveService().saveCard(catalog.catalogKey, draft.cardKey, draft),
      copy.notices.saved,
    );
  };

  const saveItem = (draft: DownloadItemDraft, card: DownloadCardRecord) => {
    if (!catalog) {
      return;
    }
    void runMutation(
      () => resolveService().saveItem(catalog.catalogKey, card.cardKey, draft.itemKey, draft),
      copy.notices.saved,
    );
  };

  const saveUpdate = (
    draft: DownloadUpdateDraft,
    card: DownloadCardRecord,
    item: DownloadItemRecord,
  ) => {
    if (!catalog) {
      return;
    }
    void runMutation(
      () => resolveService().saveUpdate(catalog.catalogKey, card.cardKey, item.itemKey, draft),
      copy.notices.saved,
    );
  };

  const deleteCard = (card: DownloadCardRecord) => {
    if (!catalog) {
      return;
    }
    void runMutation(
      () => resolveService().deleteCard(catalog.catalogKey, card.cardKey),
      copy.notices.deleted,
    );
  };

  const deleteItem = (card: DownloadCardRecord, item: DownloadItemRecord) => {
    if (!catalog) {
      return;
    }
    void runMutation(
      () => resolveService().deleteItem(catalog.catalogKey, card.cardKey, item.itemKey),
      copy.notices.deleted,
    );
  };

  const loadMoreReleases = async () => {
    if (!catalog?.appId || releaseState.status !== "ready" || releaseLoadingMore) {
      return;
    }
    setReleaseLoadingMore(true);
    try {
      const page = await resolveService().listReleases(
        catalog.appId,
        releaseState.pageInfo.page + 1,
      );
      setReleaseState({
        pageInfo: page.pageInfo,
        releases: mergeReleases(releaseState.releases, page.items),
        status: "ready",
      });
    } catch (error: unknown) {
      setReleaseState({ error, status: "error" });
    } finally {
      setReleaseLoadingMore(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-5" data-download-management>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-xl font-semibold text-[var(--sdk-color-text-primary)]">
            <Download className="h-5 w-5" />
            {copy.title}
          </h1>
          <p className="text-sm text-[var(--sdk-color-text-muted)]">{copy.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            disabled={catalogsLoading || catalogLoading}
            onClick={() => setReloadToken((token) => token + 1)}
            type="button"
            variant="outline"
          >
            <RefreshCw className={`h-4 w-4 ${catalogsLoading || catalogLoading ? "animate-spin" : ""}`} />
            {copy.refresh}
          </Button>
          <Button onClick={() => openDialog({ kind: "create-catalog" })} type="button">
            <Plus className="h-4 w-4" />
            {copy.actions.createCatalog}
          </Button>
        </div>
      </header>

      {notice ? <StatusNotice tone={notice.tone}>{notice.text}</StatusNotice> : null}
      {appsError ? (
        <StatusNotice tone="warning">{copy.fields.linkedAppLoadError}</StatusNotice>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col gap-4 xl:flex-row">
        <aside className="flex w-full shrink-0 flex-col gap-3 rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-3 xl:w-80">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--sdk-color-text-primary)]">
              {copy.catalogList.title}
            </h2>
            <Badge variant="secondary">{catalogs.length}</Badge>
          </div>
          <label className="relative">
            <span className="sr-only">{copy.catalogList.searchPlaceholder}</span>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sdk-color-text-muted)]"
            />
            <Input
              aria-label={copy.catalogList.searchPlaceholder}
              className="pl-9"
              onChange={(event) => setQuery(event.target.value)}
              placeholder={copy.catalogList.searchPlaceholder}
              value={query}
            />
          </label>
          <select
            aria-label={copy.catalogList.status}
            className="h-9 w-full rounded-[var(--sdk-radius-control)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] px-3 text-sm text-[var(--sdk-color-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sdk-color-border-focus)]"
            onChange={(event) => setStatusFilter(
              event.target.value as DownloadCatalogStatus | typeof ALL_STATUSES,
            )}
            value={statusFilter}
          >
            <option value={ALL_STATUSES}>{copy.catalogList.allStatuses}</option>
            {DOWNLOAD_CATALOG_STATUSES.map((status) => (
              <option key={status} value={status}>{copy.statuses[status]}</option>
            ))}
          </select>

          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto" data-download-catalog-list>
            {catalogsLoading ? (
              <LoadingBlock label={copy.catalogList.title} />
            ) : catalogsError ? (
              <p className="px-2 py-6 text-center text-sm text-[var(--sdk-color-text-muted)]">
                {copy.loadError}
              </p>
            ) : filteredCatalogs.length === 0 ? (
              <p className="px-2 py-6 text-center text-sm text-[var(--sdk-color-text-muted)]">
                {copy.catalogList.empty}
              </p>
            ) : (
              filteredCatalogs.map((row) => {
                const active = row.catalogKey === selectedKey;
                return (
                  <button
                    aria-current={active ? "page" : undefined}
                    className={[
                      "w-full rounded-[var(--sdk-radius-control)] border px-3 py-2.5 text-left transition-colors",
                      active
                        ? "border-[var(--sdk-color-brand-primary)] bg-[var(--sdk-color-brand-primary-soft)]"
                        : "border-transparent hover:border-[var(--sdk-color-border-default)] hover:bg-[var(--sdk-color-surface-panel-muted)]",
                    ].join(" ")}
                    data-download-catalog-item={row.catalogKey}
                    key={row.catalogKey}
                    onClick={() => selectCatalog(row.catalogKey)}
                    type="button"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="min-w-0 truncate text-sm font-medium text-[var(--sdk-color-text-primary)]">
                        {row.productName}
                      </span>
                      <StatusBadge
                        label={copy.statuses[row.status]}
                        status={row.status.toLowerCase()}
                        variant={catalogStatusVariant(row.status)}
                      />
                    </span>
                    <span className="mt-1 block truncate font-mono text-[11px] text-[var(--sdk-color-text-muted)]">
                      {row.catalogKey} · v{row.productVersion}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-[var(--sdk-color-text-muted)]">
                      {copy.columns.revision} {row.revision} · {formatDateTime(row.updatedAt)}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <section className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
          {catalogLoading ? (
            <LoadingBlock label={copy.title} />
          ) : catalogError ? (
            <StatusNotice tone="danger">
              <span className="flex flex-wrap items-center gap-3">
                <span>{catalogErrorMessage(copy, catalogError)}</span>
                <Button
                  onClick={() => setReloadToken((token) => token + 1)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {copy.retry}
                </Button>
              </span>
            </StatusNotice>
          ) : catalogsError ? (
            <StatusNotice tone="danger">
              <span className="flex flex-wrap items-center gap-3">
                <span>{catalogErrorMessage(copy, catalogsError)}</span>
                <Button
                  onClick={() => setReloadToken((token) => token + 1)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  {copy.retry}
                </Button>
              </span>
            </StatusNotice>
          ) : !catalog ? (
            <EmptyState
              actions={(
                <Button onClick={() => openDialog({ kind: "create-catalog" })} type="button">
                  <Plus className="h-4 w-4" />
                  {copy.actions.createCatalog}
                </Button>
              )}
              description={copy.emptyDescription}
              title={copy.emptyTitle}
            />
          ) : (
            <>
              <header className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-lg font-semibold text-[var(--sdk-color-text-primary)]">
                      {catalog.productName}
                    </h2>
                    <StatusBadge
                      label={copy.statuses[catalog.status]}
                      status={catalog.status.toLowerCase()}
                      variant={catalogStatusVariant(catalog.status)}
                    />
                  </div>
                  <p className="truncate text-sm text-[var(--sdk-color-text-muted)]">
                    <span className="font-mono">{catalog.catalogKey}</span>
                    {" · "}
                    {copy.fields.productVersion} {catalog.productVersion}
                    {" · "}
                    {copy.columns.revision} {catalog.revision}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    disabled={busy}
                    onClick={() => openDialog({ kind: "publish" })}
                    type="button"
                    variant="outline"
                  >
                    <Rocket className="h-4 w-4" />
                    {copy.actions.publish}
                  </Button>
                </div>
              </header>

              <Tabs onValueChange={(value) => setTab(value as CatalogTab)} value={tab}>
                <TabsList aria-label={copy.title} className="h-auto w-full flex-wrap justify-start">
                  <TabsTrigger value="overview">{copy.tabs.overview}</TabsTrigger>
                  <TabsTrigger value="downloads">{copy.tabs.downloads}</TabsTrigger>
                  <TabsTrigger value="updates">{copy.tabs.updates}</TabsTrigger>
                  <TabsTrigger value="history">{copy.tabs.history}</TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="min-h-0 flex-1 overflow-y-auto pr-1" data-download-tab={tab}>
                {tab === "overview" ? (
                  <OverviewPanel
                    apps={apps}
                    catalog={catalog}
                    copy={copy}
                    enabledUpdates={enabledUpdates}
                    installerCount={installerCount}
                    onEditCatalog={() => openDialog({
                      draft: catalogDraftFrom(catalog),
                      kind: "edit-catalog",
                    })}
                    onPublish={() => openDialog({ kind: "publish" })}
                    platformCount={platformList.length}
                  />
                ) : null}

                {tab === "downloads" ? (
                  <DownloadsPanel
                    busy={busy}
                    catalog={catalog}
                    copy={copy}
                    onAddCard={() => openDialog({ kind: "create-card" })}
                    onAddItem={(card) => openDialog({ card, kind: "create-item" })}
                    onDeleteCard={(card) => openDialog({ card, kind: "delete-card" })}
                    onDeleteItem={(card, item) => openDialog({ card, item, kind: "delete-item" })}
                    onEditCard={(card) => openDialog({ card, kind: "edit-card" })}
                    onEditItem={(card, item) => openDialog({ card, item, kind: "edit-item" })}
                    onUpdate={(card, item) => openDialog({ card, item, kind: "update" })}
                  />
                ) : null}

                {tab === "updates" ? (
                  <UpdatesPanel
                    busy={busy}
                    catalog={catalog}
                    copy={copy}
                    onConfigure={(card, item) => openDialog({ card, item, kind: "update" })}
                  />
                ) : null}

                {tab === "history" ? (
                  <HistoryPanel
                    catalog={catalog}
                    copy={copy}
                    loadingMore={releaseLoadingMore}
                    onLinkApp={() => setTab("overview")}
                    onLoadMore={() => { void loadMoreReleases(); }}
                    onRetry={() => setReloadToken((token) => token + 1)}
                    releaseState={releaseState}
                  />
                ) : null}
              </div>
            </>
          )}
        </section>
      </div>

      <DownloadCatalogEditorDialog
        apps={apps}
        busy={busy}
        currentCatalogKey={dialog.kind === "edit-catalog" ? dialog.draft.catalogKey : undefined}
        error={dialogError}
        existingCatalogKeys={catalogs.map((row) => row.catalogKey)}
        initial={dialog.kind === "edit-catalog"
          ? dialog.draft
          : initialAppId
            ? { ...emptyCatalogDraft(), appId: initialAppId }
            : undefined}
        messages={copy}
        mode={dialog.kind === "edit-catalog" ? "edit" : "create"}
        onClose={closeDialog}
        onSubmit={saveCatalog}
        open={dialog.kind === "create-catalog" || dialog.kind === "edit-catalog"}
      />

      <DownloadCardEditorDialog
        busy={busy}
        currentCardKey={dialog.kind === "edit-card" ? dialog.card.cardKey : undefined}
        error={dialogError}
        existingCards={catalog?.cards ?? []}
        initial={dialog.kind === "edit-card" ? cardDraftFrom(dialog.card) : undefined}
        messages={copy}
        mode={dialog.kind === "edit-card" ? "edit" : "create"}
        onClose={closeDialog}
        onSubmit={saveCard}
        open={dialog.kind === "create-card" || dialog.kind === "edit-card"}
      />

      <DownloadItemEditorDialog
        busy={busy}
        currentItemKey={dialog.kind === "edit-item" ? dialog.item.itemKey : undefined}
        error={dialogError}
        existingItems={
          dialog.kind === "create-item" || dialog.kind === "edit-item" ? dialog.card.items : []
        }
        initial={dialog.kind === "edit-item" ? itemDraftFrom(dialog.item) : undefined}
        messages={copy}
        mode={dialog.kind === "edit-item" ? "edit" : "create"}
        onClose={closeDialog}
        onSubmit={(draft) => {
          if (dialog.kind === "create-item" || dialog.kind === "edit-item") {
            saveItem(draft, dialog.card);
          }
        }}
        open={dialog.kind === "create-item" || dialog.kind === "edit-item"}
        surface={itemSurface(dialog, catalog)}
      />

      <DownloadUpdateEditorDialog
        busy={busy}
        channels={channels}
        error={dialogError}
        initial={dialog.kind === "update" ? updateDraftFrom(
          dialog.item.update,
          catalog?.defaultChannelKey ?? "stable",
        ) : undefined}
        messages={copy}
        onClose={closeDialog}
        onSubmit={(draft) => {
          if (dialog.kind === "update") {
            saveUpdate(draft, dialog.card, dialog.item);
          }
        }}
        open={dialog.kind === "update"}
      />

      <ConfirmActionDialog
        busy={busy}
        cancelLabel={copy.actions.cancel}
        confirmLabel={copy.actions.delete}
        description={copy.descriptions.deleteCard}
        error={dialogError}
        onCancel={closeDialog}
        onConfirm={() => {
          if (dialog.kind === "delete-card") {
            deleteCard(dialog.card);
          }
        }}
        open={dialog.kind === "delete-card"}
        title={copy.dialogs.deleteCard}
        tone="danger"
      />

      <ConfirmActionDialog
        busy={busy}
        cancelLabel={copy.actions.cancel}
        confirmLabel={copy.actions.delete}
        description={copy.descriptions.deleteItem}
        error={dialogError}
        onCancel={closeDialog}
        onConfirm={() => {
          if (dialog.kind === "delete-item") {
            deleteItem(dialog.card, dialog.item);
          }
        }}
        open={dialog.kind === "delete-item"}
        title={copy.dialogs.deleteItem}
        tone="danger"
      />

      <ConfirmActionDialog
        busy={busy}
        cancelLabel={copy.actions.cancel}
        confirmLabel={copy.actions.publish}
        description={copy.descriptions.publishCatalog}
        error={dialogError}
        onCancel={closeDialog}
        onConfirm={publishCatalog}
        open={dialog.kind === "publish"}
        title={copy.dialogs.publishCatalog}
      />
    </div>
  );
}

/** Host entry for the update & download route. */
export function CloudRouterDownloadManagementPage() {
  const { catalogKey } = useParams<{ catalogKey?: string }>();
  const navigate = useNavigate();
  return (
    <DownloadManagementPage
      initialCatalogKey={catalogKey}
      onSelectCatalog={(key) => navigate(`${DOWNLOAD_MANAGEMENT_ROUTE}/${encodeURIComponent(key)}`)}
    />
  );
}

/* -------------------------------- overview -------------------------------- */

function OverviewPanel({
  apps,
  catalog,
  copy,
  enabledUpdates,
  installerCount,
  onEditCatalog,
  onPublish,
  platformCount,
}: {
  apps: readonly DownloadAppOption[];
  catalog: DownloadCatalogRecord;
  copy: DownloadCatalogMessages;
  enabledUpdates: number;
  installerCount: number;
  onEditCatalog: () => void;
  onPublish: () => void;
  platformCount: number;
}) {
  const linkedApp = apps.find((app) => app.id === catalog.appId);
  return (
    <div className="space-y-4">
      <section
        aria-label={copy.overview.summaryTitle}
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          description={copy.tabs.downloads}
          icon={<Boxes className="h-4 w-4" />}
          label={copy.columns.cards}
          value={catalog.cards.length}
        />
        <StatCard
          description={copy.columns.installers}
          icon={<Package className="h-4 w-4" />}
          label={copy.columns.installers}
          value={installerCount}
        />
        <StatCard
          description={copy.columns.platforms}
          icon={<Monitor className="h-4 w-4" />}
          label={copy.columns.platforms}
          value={platformCount}
        />
        <StatCard
          description={templateMessage(copy.updates.coverageTemplate, {
            enabled: String(enabledUpdates),
            total: String(installerCount),
          })}
          icon={<Gauge className="h-4 w-4" />}
          label={copy.columns.autoUpdates}
          value={`${enabledUpdates}/${installerCount}`}
        />
      </section>

      <section className="rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[var(--sdk-color-text-primary)]">
              {copy.overview.configTitle}
            </h3>
            <p className="text-sm text-[var(--sdk-color-text-muted)]">
              {copy.overview.configDescription}
            </p>
          </div>
          <Button onClick={onEditCatalog} type="button" variant="outline">
            <Pencil className="h-4 w-4" />
            {copy.actions.edit}
          </Button>
        </div>
        <DescriptionList className="mt-4" columns={3}>
          <DescriptionItem>
            <DescriptionTerm>{copy.fields.productKey}</DescriptionTerm>
            <DescriptionDetails mono>{catalog.productKey}</DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{copy.fields.productVersion}</DescriptionTerm>
            <DescriptionDetails mono>{catalog.productVersion}</DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{copy.fields.defaultChannel}</DescriptionTerm>
            <DescriptionDetails>{copy.channels[catalog.defaultChannelKey]}</DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{copy.fields.linkedApp}</DescriptionTerm>
            <DescriptionDetails>
              {catalog.appId
                ? linkedApp?.name ?? linkedApp?.slug ?? catalog.appId
                : copy.fields.linkedAppPlaceholder}
            </DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{copy.overview.revision}</DescriptionTerm>
            <DescriptionDetails mono>{catalog.revision}</DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{copy.overview.updatedAt}</DescriptionTerm>
            <DescriptionDetails>{formatDateTime(catalog.updatedAt)}</DescriptionDetails>
          </DescriptionItem>
        </DescriptionList>
      </section>

      <section className="rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-[var(--sdk-color-text-primary)]">
              <Rocket className="h-4 w-4" />
              {copy.overview.publishTitle}
            </h3>
            <p className="text-sm text-[var(--sdk-color-text-muted)]">
              {copy.overview.publishDescription}
            </p>
          </div>
          <Button disabled={catalog.status === "ARCHIVED"} onClick={onPublish} type="button">
            <Rocket className="h-4 w-4" />
            {copy.actions.publish}
          </Button>
        </div>
        <p className="mt-3 text-sm text-[var(--sdk-color-text-secondary)]">
          {catalog.status === "PUBLISHED"
            ? copy.overview.publishPublishedHint
            : catalog.status === "ARCHIVED"
              ? copy.overview.publishArchivedHint
              : copy.overview.publishDraftHint}
        </p>
        <DescriptionList className="mt-3" columns={3}>
          <DescriptionItem>
            <DescriptionTerm>{copy.columns.status}</DescriptionTerm>
            <DescriptionDetails>{copy.statuses[catalog.status]}</DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{copy.overview.publishedAt}</DescriptionTerm>
            <DescriptionDetails>{formatDateTime(catalog.publishedAt)}</DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{copy.overview.createdAt}</DescriptionTerm>
            <DescriptionDetails>{formatDateTime(catalog.createdAt)}</DescriptionDetails>
          </DescriptionItem>
        </DescriptionList>
      </section>
    </div>
  );
}

/* -------------------------------- downloads -------------------------------- */

function DownloadsPanel({
  busy,
  catalog,
  copy,
  onAddCard,
  onAddItem,
  onDeleteCard,
  onDeleteItem,
  onEditCard,
  onEditItem,
  onUpdate,
}: {
  busy: boolean;
  catalog: DownloadCatalogRecord;
  copy: DownloadCatalogMessages;
  onAddCard: () => void;
  onAddItem: (card: DownloadCardRecord) => void;
  onDeleteCard: (card: DownloadCardRecord) => void;
  onDeleteItem: (card: DownloadCardRecord, item: DownloadItemRecord) => void;
  onEditCard: (card: DownloadCardRecord) => void;
  onEditItem: (card: DownloadCardRecord, item: DownloadItemRecord) => void;
  onUpdate: (card: DownloadCardRecord, item: DownloadItemRecord) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[var(--sdk-color-text-primary)]">
            {copy.cards.title}
          </h3>
          <p className="text-sm text-[var(--sdk-color-text-muted)]">{copy.cards.description}</p>
        </div>
        <Button onClick={onAddCard} type="button">
          <Plus className="h-4 w-4" />
          {copy.actions.addCard}
        </Button>
      </div>

      {catalog.cards.length === 0 ? (
        <EmptyState
          actions={(
            <Button onClick={onAddCard} type="button">
              <Plus className="h-4 w-4" />
              {copy.actions.addCard}
            </Button>
          )}
          description={copy.cards.emptyDescription}
          title={copy.cards.emptyTitle}
        />
      ) : (
        catalog.cards.map((card) => (
          <CardPanel
            busy={busy}
            card={card}
            copy={copy}
            key={card.cardKey}
            onAddItem={onAddItem}
            onDeleteCard={onDeleteCard}
            onDeleteItem={onDeleteItem}
            onEditCard={onEditCard}
            onEditItem={onEditItem}
            onUpdate={onUpdate}
          />
        ))
      )}
    </div>
  );
}

function CardPanel({
  busy,
  card,
  copy,
  onAddItem,
  onDeleteCard,
  onDeleteItem,
  onEditCard,
  onEditItem,
  onUpdate,
}: {
  busy: boolean;
  card: DownloadCardRecord;
  copy: DownloadCatalogMessages;
  onAddItem: (card: DownloadCardRecord) => void;
  onDeleteCard: (card: DownloadCardRecord) => void;
  onDeleteItem: (card: DownloadCardRecord, item: DownloadItemRecord) => void;
  onEditCard: (card: DownloadCardRecord) => void;
  onEditItem: (card: DownloadCardRecord, item: DownloadItemRecord) => void;
  onUpdate: (card: DownloadCardRecord, item: DownloadItemRecord) => void;
}) {
  const surface = cardSurface(card);
  const columns: DataTableColumn<DownloadItemRecord>[] = [
    {
      cell: (item) => (
        <div className="flex items-start gap-2">
          <PlatformIcon platform={item.platform} />
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-[var(--sdk-color-text-primary)]">
              {itemPlatformLabel(copy, card.kind, item.platform)} · {copy.architectures[item.architecture]}
            </div>
            <div className="truncate font-mono text-[11px] text-[var(--sdk-color-text-muted)]">
              {item.itemKey}
            </div>
          </div>
        </div>
      ),
      headerProps: { className: "whitespace-nowrap" },
      header: copy.columns.platformArch,
      id: "target",
      width: 192,
    },
    {
      cell: (item) => (
        <div className="min-w-0">
          <div className="whitespace-nowrap font-mono text-sm text-[var(--sdk-color-text-primary)]">
            {item.version || "—"}
          </div>
          {item.releaseTag ? (
            <div className="truncate font-mono text-[11px] text-[var(--sdk-color-text-muted)]">
              {item.releaseTag}
            </div>
          ) : null}
        </div>
      ),
      headerProps: { className: "whitespace-nowrap" },
      header: copy.columns.version,
      id: "version",
      width: 108,
    },
    {
      cell: (item) => (
        <div className="min-w-0">
          <div className="truncate text-sm text-[var(--sdk-color-text-primary)]">{item.label}</div>
          {item.fileName ? (
            <div className="truncate font-mono text-[11px] text-[var(--sdk-color-text-muted)]">
              {item.fileName}
            </div>
          ) : null}
        </div>
      ),
      headerProps: { className: "whitespace-nowrap" },
      header: copy.columns.label,
      id: "label",
      width: 210,
    },
    {
      cell: (item) => <SourceCell copy={copy} item={item} />,
      headerProps: { className: "whitespace-nowrap" },
      header: copy.columns.source,
      id: "source",
      width: 248,
    },
    {
      cell: (item) => (
        <span className="whitespace-nowrap text-sm tabular-nums text-[var(--sdk-color-text-secondary)]">
          {formatBytes(item.sizeBytes)}
        </span>
      ),
      headerProps: { className: "whitespace-nowrap" },
      header: copy.columns.size,
      id: "size",
      width: 100,
    },
    {
      cell: (item) => <UpdateCell copy={copy} item={item} />,
      headerProps: { className: "whitespace-nowrap" },
      header: copy.columns.update,
      id: "update",
      width: 236,
    },
    {
      cell: (item) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            aria-label={`${copy.actions.edit} ${item.itemKey}`}
            disabled={busy}
            onClick={() => onEditItem(card, item)}
            size="sm"
            type="button"
            variant="ghost"
          >
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <Button
            aria-label={`${copy.actions.configureUpdate} ${item.itemKey}`}
            disabled={busy}
            onClick={() => onUpdate(card, item)}
            size="sm"
            type="button"
            variant="ghost"
          >
            <Settings2 className="h-3.5 w-3.5" />
          </Button>
          <Button
            aria-label={`${copy.actions.delete} ${item.itemKey}`}
            disabled={busy}
            onClick={() => onDeleteItem(card, item)}
            size="sm"
            type="button"
            variant="ghost"
          >
            <Trash2 className="h-3.5 w-3.5 text-[var(--sdk-color-state-danger)]" />
          </Button>
        </div>
      ),
      align: "right",
      headerProps: { className: "whitespace-nowrap" },
      header: copy.columns.actions,
      id: "actions",
      width: 160,
    },
  ];

  return (
    <section
      className="space-y-3 rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-4"
      data-download-card={card.cardKey}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="truncate text-sm font-semibold text-[var(--sdk-color-text-primary)]">
              {card.title}
            </h4>
            <Badge variant="outline">{copy.surfaceKinds[surface]}</Badge>
            <Badge variant="outline">{copy.primaryStrategies[card.primaryStrategy]}</Badge>
            {card.badge ? <Badge variant="success">{card.badge}</Badge> : null}
            {card.hidden ? <Badge variant="secondary">{copy.fields.hidden}</Badge> : null}
            <Badge variant="secondary">{copy.cards.installers} {card.items.length}</Badge>
          </div>
          <p className="truncate text-sm text-[var(--sdk-color-text-muted)]">
            <span className="font-mono">{card.cardKey}</span>
            {card.description ? ` · ${card.description}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button disabled={busy} onClick={() => onAddItem(card)} size="sm" type="button">
            <Plus className="h-3.5 w-3.5" />
            {copy.actions.addInstaller}
          </Button>
          <Button
            disabled={busy}
            onClick={() => onEditCard(card)}
            size="sm"
            type="button"
            variant="outline"
          >
            <Pencil className="h-3.5 w-3.5" />
            {copy.actions.edit}
          </Button>
          <Button
            disabled={busy}
            onClick={() => onDeleteCard(card)}
            size="sm"
            type="button"
            variant="outline"
          >
            <Trash2 className="h-3.5 w-3.5 text-[var(--sdk-color-state-danger)]" />
            {copy.actions.delete}
          </Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        density="compact"
        emptyDescription={copy.cards.emptyInstallers}
        emptyTitle={copy.cards.emptyInstallers}
        getRowId={(item) => item.itemKey}
        rows={[...card.items]}
        slotProps={{ table: { className: "min-w-[1254px] table-fixed" } }}
        stickyHeader
      />
    </section>
  );
}

/* --------------------------------- updates --------------------------------- */

function UpdatesPanel({
  busy,
  catalog,
  copy,
  onConfigure,
}: {
  busy: boolean;
  catalog: DownloadCatalogRecord;
  copy: DownloadCatalogMessages;
  onConfigure: (card: DownloadCardRecord, item: DownloadItemRecord) => void;
}) {
  const rows = useMemo(
    () => catalog.cards.flatMap((card) => card.items.map((item) => ({ card, item }))),
    [catalog.cards],
  );
  const enabled = rows.filter((row) => row.item.update?.enabled === true).length;

  const columns: DataTableColumn<{ card: DownloadCardRecord; item: DownloadItemRecord }>[] = [
    {
      cell: (row) => (
        <div className="min-w-0">
          <div className="truncate text-sm text-[var(--sdk-color-text-primary)]">{row.card.title}</div>
          <div className="truncate font-mono text-[11px] text-[var(--sdk-color-text-muted)]">
            {row.item.itemKey}
          </div>
        </div>
      ),
      header: copy.columns.card,
      id: "card",
      width: 180,
    },
    {
      cell: (row) => (
        <span className="text-sm text-[var(--sdk-color-text-primary)]">
          {itemPlatformLabel(copy, row.card.kind, row.item.platform)} · {copy.architectures[row.item.architecture]}
        </span>
      ),
      header: copy.columns.platformArch,
      id: "target",
      width: 150,
    },
    {
      cell: (row) => (
        <span className="font-mono text-sm text-[var(--sdk-color-text-secondary)]">
          {row.item.version || "—"}
        </span>
      ),
      header: copy.columns.version,
      id: "version",
      width: 120,
    },
    {
      cell: (row) => (
        <div className="flex flex-col items-start gap-1">
          <StatusBadge
            label={row.item.update
              ? (row.item.update.enabled ? copy.updates.enabled : copy.updates.disabled)
              : copy.updates.notConfigured}
            status={row.item.update?.enabled ? "active" : "disabled"}
            variant={row.item.update?.enabled ? "success" : "secondary"}
          />
          <span className="text-[11px] text-[var(--sdk-color-text-muted)]">
            {row.item.update?.provider ? copy.providers[row.item.update.provider] : "—"}
          </span>
          {row.item.update && (row.item.update.allowPrerelease || row.item.update.allowDowngrade) ? (
            <span className="text-[11px] text-[var(--sdk-color-text-muted)]">
              {[
                row.item.update.allowPrerelease ? copy.fields.allowPrerelease : null,
                row.item.update.allowDowngrade ? copy.fields.allowDowngrade : null,
              ].filter(Boolean).join(" · ")}
            </span>
          ) : null}
        </div>
      ),
      header: copy.columns.status,
      id: "update",
      width: 150,
    },
    {
      cell: (row) => (
        <div className="flex flex-col">
          <span className="text-sm text-[var(--sdk-color-text-secondary)]">
            {row.item.update?.channelKey ? copy.channels[row.item.update.channelKey] : "—"}
          </span>
          {row.item.update && row.item.update.allowedChannels.length > 0 ? (
            <span className="text-[11px] text-[var(--sdk-color-text-muted)]">
              {row.item.update.allowedChannels.map((channel) => copy.channels[channel]).join(" · ")}
            </span>
          ) : null}
        </div>
      ),
      header: copy.fields.channelKey,
      id: "channel",
      width: 110,
    },
    {
      cell: (row) => (
        <span className="text-sm tabular-nums text-[var(--sdk-color-text-secondary)]">
          {row.item.update ? `${row.item.update.rolloutPercentage}%` : "—"}
        </span>
      ),
      header: copy.fields.rollout,
      id: "rollout",
      width: 100,
    },
    {
      cell: (row) => (
        <div className="flex flex-col">
          <span className="text-sm tabular-nums text-[var(--sdk-color-text-secondary)]">
            {row.item.update ? String(row.item.update.checkIntervalMinutes) : "—"}
          </span>
          {row.item.update?.minimumSupportedVersion ? (
            <span className="font-mono text-[11px] text-[var(--sdk-color-text-muted)]">
              ≥ {row.item.update.minimumSupportedVersion}
            </span>
          ) : null}
        </div>
      ),
      header: copy.fields.checkInterval,
      id: "interval",
      width: 130,
    },
    {
      cell: (row) => (
        <Button
          disabled={busy}
          onClick={() => onConfigure(row.card, row.item)}
          size="sm"
          type="button"
          variant="outline"
        >
          <Settings2 className="h-3.5 w-3.5" />
          {copy.actions.configureUpdate}
        </Button>
      ),
      align: "right",
      header: copy.columns.actions,
      id: "actions",
      width: 150,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[var(--sdk-color-text-primary)]">
            {copy.updates.title}
          </h3>
          <p className="text-sm text-[var(--sdk-color-text-muted)]">{copy.updates.description}</p>
        </div>
        <Badge variant={enabled > 0 ? "success" : "secondary"}>
          {templateMessage(copy.updates.coverageTemplate, {
            enabled: String(enabled),
            total: String(rows.length),
          })}
        </Badge>
      </div>
      <DataTable
        columns={columns}
        density="compact"
        emptyDescription={copy.updates.emptyDescription}
        emptyTitle={copy.updates.emptyTitle}
        getRowId={(row) => `${row.card.cardKey}/${row.item.itemKey}`}
        rows={rows}
        stickyHeader
      />
    </div>
  );
}

/* --------------------------------- history --------------------------------- */

function HistoryPanel({
  catalog,
  copy,
  loadingMore,
  onLinkApp,
  onLoadMore,
  onRetry,
  releaseState,
}: {
  catalog: DownloadCatalogRecord;
  copy: DownloadCatalogMessages;
  loadingMore: boolean;
  onLinkApp: () => void;
  onLoadMore: () => void;
  onRetry: () => void;
  releaseState: ReleaseState;
}) {
  const matrixRows = catalog.cards.flatMap((card) => card.items.map((item) => ({ card, item })));
  const matrixColumns: DataTableColumn<{ card: DownloadCardRecord; item: DownloadItemRecord }>[] = [
    {
      cell: (row) => (
        <div className="min-w-0">
          <div className="truncate text-sm text-[var(--sdk-color-text-primary)]">{row.card.title}</div>
          <div className="truncate font-mono text-[11px] text-[var(--sdk-color-text-muted)]">
            {row.card.cardKey}
          </div>
        </div>
      ),
      header: copy.columns.card,
      id: "card",
      width: 180,
    },
    {
      cell: (row) => (
        <span className="text-sm text-[var(--sdk-color-text-primary)]">
          {itemPlatformLabel(copy, row.card.kind, row.item.platform)} · {copy.architectures[row.item.architecture]}
        </span>
      ),
      header: copy.columns.platformArch,
      id: "target",
      width: 160,
    },
    {
      cell: (row) => (
        <span className="font-mono text-sm text-[var(--sdk-color-text-secondary)]">
          {row.item.version || "—"}
        </span>
      ),
      header: copy.columns.version,
      id: "version",
      width: 120,
    },
    {
      cell: (row) => (
        <span className="font-mono text-sm text-[var(--sdk-color-text-secondary)]">
          {row.item.releaseTag || "—"}
        </span>
      ),
      header: copy.fields.releaseTag,
      id: "releaseTag",
      width: 130,
    },
    {
      cell: (row) => (
        <span className="text-sm text-[var(--sdk-color-text-secondary)]">
          {row.item.update?.channelKey ? copy.channels[row.item.update.channelKey] : "—"}
        </span>
      ),
      header: copy.fields.channelKey,
      id: "channel",
      width: 110,
    },
    {
      cell: (row) => (
        <div className="flex min-w-0 flex-col gap-0.5">
          <StatusBadge
            className="whitespace-nowrap"
            label={row.item.disabled ? copy.fields.disabled : copy.updates.enabled}
            status={row.item.disabled ? "disabled" : "active"}
            variant={row.item.disabled ? "secondary" : "success"}
          />
          {row.item.disabled && row.item.unavailableLabel ? (
            <span
              className="truncate text-[11px] text-[var(--sdk-color-text-muted)]"
              title={row.item.unavailableLabel}
            >
              {row.item.unavailableLabel}
            </span>
          ) : null}
        </div>
      ),
      header: copy.columns.status,
      id: "status",
      width: 120,
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-[var(--sdk-color-text-primary)]">
          {copy.history.title}
        </h3>
        <p className="text-sm text-[var(--sdk-color-text-muted)]">{copy.history.description}</p>
      </div>

      <section className="space-y-2 rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-4">
        <h4 className="text-sm font-semibold text-[var(--sdk-color-text-primary)]">
          {copy.history.currentMatrix}
        </h4>
        <p className="text-xs text-[var(--sdk-color-text-muted)]">
          {copy.history.currentMatrixDescription}
        </p>
        <DataTable
          columns={matrixColumns}
          density="compact"
          emptyDescription={copy.cards.emptyInstallers}
          emptyTitle={copy.cards.emptyInstallers}
          getRowId={(row) => `${row.card.cardKey}/${row.item.itemKey}`}
          rows={matrixRows}
          stickyHeader
        />
      </section>

      <section className="space-y-2 rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-4">
        <h4 className="text-sm font-semibold text-[var(--sdk-color-text-primary)]">
          {copy.history.catalogRevision}
        </h4>
        <p className="text-xs text-[var(--sdk-color-text-muted)]">
          {copy.history.revisionsDescription}
        </p>
        <DescriptionList columns={3}>
          <DescriptionItem>
            <DescriptionTerm>{copy.columns.status}</DescriptionTerm>
            <DescriptionDetails>{copy.statuses[catalog.status]}</DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{copy.columns.revision}</DescriptionTerm>
            <DescriptionDetails mono>{catalog.revision}</DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{copy.overview.publishedAt}</DescriptionTerm>
            <DescriptionDetails>{formatDateTime(catalog.publishedAt)}</DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{copy.overview.createdAt}</DescriptionTerm>
            <DescriptionDetails>{formatDateTime(catalog.createdAt)}</DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{copy.overview.updatedAt}</DescriptionTerm>
            <DescriptionDetails>{formatDateTime(catalog.updatedAt)}</DescriptionDetails>
          </DescriptionItem>
          <DescriptionItem>
            <DescriptionTerm>{copy.fields.productVersion}</DescriptionTerm>
            <DescriptionDetails mono>{catalog.productVersion}</DescriptionDetails>
          </DescriptionItem>
        </DescriptionList>
      </section>

      <section className="space-y-2 rounded-[var(--sdk-radius-panel)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)] p-4">
        <h4 className="flex items-center gap-2 text-sm font-semibold text-[var(--sdk-color-text-primary)]">
          <History className="h-4 w-4" />
          {copy.history.releaseHistory}
        </h4>
        <p className="text-xs text-[var(--sdk-color-text-muted)]">
          {copy.history.releaseHistoryDescription}
        </p>
        <ReleaseHistoryBlock
          appLinked={Boolean(catalog.appId)}
          copy={copy}
          loadingMore={loadingMore}
          onLinkApp={onLinkApp}
          onLoadMore={onLoadMore}
          onRetry={onRetry}
          state={releaseState}
        />
      </section>
    </div>
  );
}

function ReleaseHistoryBlock({
  appLinked,
  copy,
  loadingMore,
  onLinkApp,
  onLoadMore,
  onRetry,
  state,
}: {
  appLinked: boolean;
  copy: DownloadCatalogMessages;
  loadingMore: boolean;
  onLinkApp: () => void;
  onLoadMore: () => void;
  onRetry: () => void;
  state: ReleaseState;
}) {
  if (!appLinked) {
    return (
      <EmptyState
        actions={(
          <Button onClick={onLinkApp} size="sm" type="button" variant="outline">
            <Link2 className="h-3.5 w-3.5" />
            {copy.actions.linkApp}
          </Button>
        )}
        description={copy.history.releaseHistoryNoAppHint}
        title={copy.history.releaseHistoryNoApp}
      />
    );
  }
  if (state.status === "loading" || state.status === "idle") {
    return <LoadingBlock label={copy.history.releaseHistory} />;
  }
  if (state.status === "error") {
    return (
      <StatusNotice tone="danger">
        <span className="flex flex-wrap items-center gap-3">
          <span>{copy.history.releasesLoadError}</span>
          <Button onClick={onRetry} size="sm" type="button" variant="outline">
            {copy.retry}
          </Button>
        </span>
      </StatusNotice>
    );
  }
  if (state.releases.length === 0) {
    return (
      <EmptyState
        description={copy.history.releaseHistoryEmpty}
        title={copy.history.releaseHistory}
      />
    );
  }
  const columns: DataTableColumn<DownloadReleaseRecord>[] = [
    {
      cell: (release) => (
        <span className="font-mono text-sm font-medium text-[var(--sdk-color-text-primary)]">
          {release.semanticVersion}
        </span>
      ),
      header: copy.columns.releaseVersion,
      id: "version",
      width: 150,
    },
    {
      cell: (release) => (
        <span className="font-mono text-sm text-[var(--sdk-color-text-secondary)]">
          {release.buildNumber || "—"}
        </span>
      ),
      header: copy.columns.buildNumber,
      id: "build",
      width: 120,
    },
    {
      cell: (release) => (
        <span
          className="font-mono text-xs text-[var(--sdk-color-text-secondary)]"
          title={release.platformTargetId ?? ""}
        >
          {release.platformTargetId ? shortId(release.platformTargetId) : "—"}
        </span>
      ),
      header: copy.columns.releaseTarget,
      id: "target",
      width: 150,
    },
    {
      cell: (release) => (
        <Badge variant={releaseStatusVariant(release.releaseStatus)}>
          {copy.releaseStatuses[release.releaseStatus] ?? release.releaseStatus}
        </Badge>
      ),
      header: copy.columns.releaseStatus,
      id: "status",
      width: 140,
    },
    {
      cell: (release) => formatDateTime(release.createdAt),
      header: copy.columns.releaseCreatedAt,
      id: "createdAt",
      width: 190,
    },
  ];
  return (
    <>
      <DataTable
        columns={columns}
        density="compact"
        emptyDescription={copy.history.releaseHistoryEmpty}
        emptyTitle={copy.history.releaseHistory}
        getRowId={(release) => release.id}
        rows={[...state.releases]}
        stickyHeader
      />
      {state.pageInfo.hasMore ? (
        <div className="flex justify-end">
          <Button
            disabled={loadingMore}
            onClick={onLoadMore}
            size="sm"
            type="button"
            variant="outline"
          >
            {loadingMore ? copy.actions.loadingMore : copy.actions.loadMore}
          </Button>
        </div>
      ) : null}
    </>
  );
}

/* --------------------------------- pieces --------------------------------- */

function SourceCell({ copy, item }: { copy: DownloadCatalogMessages; item: DownloadItemRecord }) {
  if (item.disabled) {
    return <Badge variant="secondary">{copy.fields.disabled}</Badge>;
  }
  const drive = asRecord(item.downloadSource.drive);
  if (Object.keys(drive).length > 0) {
    const nodeId = typeof drive.nodeId === "string" ? drive.nodeId : "";
    return (
      <span className="flex min-w-0 max-w-full items-center gap-1.5 text-xs text-[var(--sdk-color-text-secondary)]">
        <HardDrive className="h-3.5 w-3.5 shrink-0" />
        <span className="min-w-0 truncate font-mono">{nodeId ? shortId(nodeId) : "—"}</span>
      </span>
    );
  }
  const href = typeof item.downloadSource.href === "string" ? item.downloadSource.href : "";
  if (!href) {
    return <span className="text-xs text-[var(--sdk-color-text-muted)]">—</span>;
  }
  return (
    <a
      className="flex min-w-0 max-w-full items-center gap-1.5 text-xs text-[var(--sdk-color-brand-primary)] underline-offset-2 hover:underline"
      href={href}
      rel="noreferrer"
      target="_blank"
      title={href}
    >
      <Link2 className="h-3.5 w-3.5 shrink-0" />
      <span className="min-w-0 truncate">{href.replace(/^https?:\/\//u, "")}</span>
    </a>
  );
}

function UpdateCell({ copy, item }: { copy: DownloadCatalogMessages; item: DownloadItemRecord }) {
  const update = item.update;
  if (!update) {
    return <span className="text-xs text-[var(--sdk-color-text-muted)]">—</span>;
  }
  const summary = `${copy.providers[update.provider]} · ${copy.channels[update.channelKey]} · ${update.rolloutPercentage}%`;
  return (
    <div className="flex min-w-0 max-w-full flex-col items-start gap-1">
      <StatusBadge
        className="whitespace-nowrap"
        label={update.enabled ? copy.updates.enabled : copy.updates.disabled}
        status={update.enabled ? "active" : "disabled"}
        variant={update.enabled ? "success" : "secondary"}
      />
      <span
        className="block max-w-full truncate text-[11px] text-[var(--sdk-color-text-muted)]"
        title={summary}
      >
        {summary}
      </span>
    </div>
  );
}

function PlatformIcon({ platform }: { platform: DownloadItemRecord["platform"] }) {
  const Icon = platform === "android" || platform === "ios" || platform === "harmonyos"
    ? Smartphone
    : platform === "docker" || platform === "helm"
      ? Container
      : platform === "generic"
        ? Globe2
        : Monitor;
  return <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[var(--sdk-color-text-muted)]" />;
}

/**
 * Installer platform label.
 *
 * The Deploy wire has no dedicated mini-program platform: a mini program
 * installer is a `generic` package inside a `mini-program` surface. The
 * surface is the product fact an operator reads, so it wins over the generic
 * transport value.
 */
function itemPlatformLabel(
  copy: DownloadCatalogMessages,
  cardKind: string | undefined,
  platform: DownloadItemRecord["platform"],
): string {
  if (platform === "generic" && resolveDownloadSurface(cardKind) === "mini-program") {
    return copy.surfaceKinds["mini-program"];
  }
  return copy.platforms[platform];
}

function ConfirmActionDialog({
  busy,
  cancelLabel,
  confirmLabel,
  description,
  error,
  onCancel,
  onConfirm,
  open,
  title,
  tone = "default",
}: {
  busy: boolean;
  cancelLabel: string;
  confirmLabel: string;
  description: string;
  error?: string | undefined;
  onCancel: () => void;
  onConfirm: () => void;
  open: boolean;
  title: string;
  tone?: "default" | "danger";
}) {
  return (
    <Modal onOpenChange={(next) => { if (!next) onCancel(); }} open={open}>
      <ModalContent size="sm">
        <ModalHeader>
          <ModalTitle>{title}</ModalTitle>
          <ModalDescription>{description}</ModalDescription>
        </ModalHeader>
        {error ? (
          <ModalBody>
            <StatusNotice tone="danger">{error}</StatusNotice>
          </ModalBody>
        ) : null}
        <ModalFooter>
          <Button disabled={busy} onClick={onCancel} type="button" variant="secondary">
            {cancelLabel}
          </Button>
          <Button
            disabled={busy}
            onClick={onConfirm}
            type="button"
            variant={tone === "danger" ? "danger" : "primary"}
          >
            {confirmLabel}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

/* -------------------------------- helpers --------------------------------- */

function itemSurface(
  dialog: DialogState,
  catalog: DownloadCatalogRecord | undefined,
): DownloadSurfaceKind {
  if (dialog.kind === "create-item" || dialog.kind === "edit-item") {
    return cardSurface(dialog.card);
  }
  return resolveDownloadSurface(catalog?.cards[0]?.kind);
}

function catalogStatusVariant(status: DownloadCatalogStatus): StatusBadgeVariant {
  switch (status) {
    case "PUBLISHED":
      return "success";
    case "ARCHIVED":
      return "secondary";
    default:
      return "warning";
  }
}

function releaseStatusVariant(
  status: string,
): "success" | "warning" | "danger" | "secondary" | "outline" {
  switch (status.toUpperCase()) {
    case "ACTIVE":
      return "success";
    case "SUPERSEDED":
    case "DEPRECATED":
      return "warning";
    case "RETIRED":
    case "ARCHIVED":
      return "secondary";
    default:
      return "outline";
  }
}

function catalogErrorMessage(copy: DownloadCatalogMessages, error: unknown): string {
  if (isDownloadCatalogForbidden(error)) {
    return copy.loadErrorForbidden;
  }
  switch (classifyDownloadCatalogError(error)) {
    case "not-found":
      return copy.loadErrorNotFound;
    case "unavailable":
      return copy.loadErrorUnavailable;
    default:
      return copy.loadError;
  }
}

function mutationErrorMessage(copy: DownloadCatalogMessages, error: unknown): string {
  if (isDownloadCatalogForbidden(error)) {
    return copy.loadErrorForbidden;
  }
  const kind = classifyDownloadCatalogError(error);
  if ((kind === "validation" || kind === "conflict") && error instanceof Error) {
    return `${copy.notices.failed}: ${error.message}`;
  }
  return copy.notices.failed;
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
    timeStyle: "short",
  }).format(parsed);
}

function formatBytes(value: string | undefined): string {
  if (!value) {
    return "—";
  }
  const bytes = Number(value);
  if (!Number.isFinite(bytes) || bytes < 0) {
    return "—";
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const units = ["KB", "MB", "GB", "TB"];
  let size = bytes / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size.toFixed(size >= 10 ? 1 : 2)} ${units[unit]}`;
}

function shortId(value: string): string {
  return value.length <= 16 ? value : `${value.slice(0, 10)}…${value.slice(-4)}`;
}

function itemHasDownloadSource(item: DownloadItemRecord): boolean {
  const drive = asRecord(item.downloadSource.drive);
  if (typeof drive.nodeId === "string" && drive.nodeId.trim() !== "") {
    return true;
  }
  return typeof item.downloadSource.href === "string"
    && item.downloadSource.href.trim() !== "";
}

function mergeReleases(
  loaded: readonly DownloadReleaseRecord[],
  incoming: readonly DownloadReleaseRecord[],
): DownloadReleaseRecord[] {
  const byId = new Map(loaded.map((release) => [release.id, release]));
  for (const release of incoming) {
    byId.set(release.id, release);
  }
  return [...byId.values()];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
