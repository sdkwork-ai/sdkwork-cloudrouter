import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams, useInRouterContext } from "react-router-dom";
import { Download, FolderTree, Plus, Search } from "lucide-react";
import { Button, ConfirmDialog, Input, StatusNotice } from "@sdkwork/ui-pc-react";
import {
  CascadeCategoryManager,
  type CascadeCategoryNode,
} from "@sdkwork/cloudroutes-pc-commons";

import {
  AppCenterListHeader,
  AppCenterRefreshButton,
  AppCenterSummaryFooter,
} from "./AppCenterListShell";
import type { ApplicationCatalogMessages } from "../i18n";
import { templateMessage } from "../services/message-template";
import { CategoryItemActionsMenu } from "./CategoryItemActionsMenu";
import { ScaffoldCategoryFormDrawer } from "./ScaffoldCategoryFormDrawer";
import { isApplicationCenterActionAllowed } from "../permissions/application-center-actions";
import {
  getApplicationScaffoldService,
  isApplicationScaffoldUnavailable,
} from "../services/application-scaffolds";
import {
  ApplicationScaffoldAdminServiceError,
  getApplicationScaffoldAdminService,
  isApplicationScaffoldAdminForbidden,
  isApplicationScaffoldAdminUnavailable,
  type ApplicationScaffoldAdminService,
  type ScaffoldCategory,
  type ScaffoldCategoryInput,
} from "../services/application-scaffold-admin";
import type { ApplicationScaffoldService } from "../types/application-scaffolds";
import {
  buildScaffoldCategoryExport,
  downloadJsonDocument,
} from "../services/category-export";
import {
  planCategoryImport,
  type CategoryImportPlan,
} from "../services/category-import";

interface CategoryNode extends CascadeCategoryNode {
  id: string;
  displayName: string;
}

/**
 * Scaffold taxonomy as a five-column cascade.
 *
 * The Deploy backend owns the hierarchy; the app-plane category list is used as
 * a read-only fallback when that backend is unavailable. CRUD actions are
 * injected per node and per column, so any category level can be created,
 * edited, disabled, or deleted from the cascade.
 */
export interface ApplicationScaffoldCategoryPanelProps {
  messages: ApplicationCatalogMessages;
  service?: ApplicationScaffoldAdminService;
  /** Read-only fallback used when the backend-admin surface is unavailable. */
  fallbackService?: Pick<ApplicationScaffoldService, "listCategories">;
  /** Test/host seam: defaults to the action permission resolution. */
  canWrite?: boolean;
}

/**
 * Scaffold taxonomy as a five-column cascade.
 *
 * The router-aware wrapper deep-links `?category=<id>`; the panel itself stays
 * usable outside a router (tests, embedded consoles).
 */
export function ApplicationScaffoldCategoryPanel(props: ApplicationScaffoldCategoryPanelProps) {
  const inRouter = useInRouterContext();
  return inRouter
    ? <RouterConnectedScaffoldCategoryPanel {...props} />
    : <ApplicationScaffoldCategoryPanelContent {...props} />;
}

function RouterConnectedScaffoldCategoryPanel(props: ApplicationScaffoldCategoryPanelProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedCategoryId = searchParams.get("category") ?? undefined;
  const onCategorySelect = useCallback((id?: string) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (id) {
        next.set("category", id);
      } else {
        next.delete("category");
      }
      return next;
    }, { replace: true });
  }, [setSearchParams]);
  return (
    <ApplicationScaffoldCategoryPanelContent
      {...props}
      onCategorySelect={onCategorySelect}
      selectedCategoryId={selectedCategoryId}
    />
  );
}

function ApplicationScaffoldCategoryPanelContent({
  canWrite = isApplicationCenterActionAllowed("scaffoldCategoryWrite"),
  fallbackService,
  messages,
  onCategorySelect,
  selectedCategoryId,
  service: injectedService,
}: ApplicationScaffoldCategoryPanelProps & {
  selectedCategoryId?: string;
  onCategorySelect?: (id?: string) => void;
}) {
  const copy = messages.scaffoldCategories;
  const service = useMemo(
    () => injectedService ?? getApplicationScaffoldAdminService(),
    [injectedService],
  );
  const [state, setState] = useState<{
    status: "loading" | "ready" | "error";
    items: readonly ScaffoldCategory[];
    error?: unknown;
    readOnly?: boolean;
  }>({ status: "loading", items: [] });
  const [reloadToken, setReloadToken] = useState(0);
  const [formTarget, setFormTarget] = useState<{ category?: ScaffoldCategory; parentId?: string }>();
  const [deleteTarget, setDeleteTarget] = useState<ScaffoldCategory>();
  const [deleting, setDeleting] = useState(false);
  const [dialogError, setDialogError] = useState<unknown>();
  const [actionError, setActionError] = useState<unknown>();
  const [notice, setNotice] = useState<string>();
  const [deleteBlocked, setDeleteBlocked] = useState(false);
  const [selectedPath, setSelectedPath] = useState<readonly CategoryNode[]>([]);
  const [locateQuery, setLocateQuery] = useState("");
  const [locatePath, setLocatePath] = useState<readonly string[]>([]);
  const [locateKey, setLocateKey] = useState(0);
  const [locateMiss, setLocateMiss] = useState(false);
  const [importPlan, setImportPlan] = useState<CategoryImportPlan>();
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string>();
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    // Preserve the current tree during reload so the cascade keeps its
    // selected parent and the newly created child appears in the next column.
    setState((current) => ({ ...current, status: "loading" }));
    void service.listCategories().then(
      (items) => {
        if (!cancelled) {
          setState({ status: "ready", items: sortScaffoldCategories(items) });
        }
      },
      async (error: unknown) => {
        if (isApplicationScaffoldAdminUnavailable(error)) {
          try {
            const fallback = fallbackService ?? getApplicationScaffoldService();
            const items = await fallback.listCategories();
            if (!cancelled) {
              setState({
                status: "ready",
                readOnly: true,
                items: sortScaffoldCategories(items.map((item) => ({
                  id: item.id,
                  categoryKey: item.categoryKey,
                  displayName: item.displayName,
                  ...(item.description ? { description: item.description } : {}),
                  ...(item.parentId ? { parentId: item.parentId } : {}),
                  sortOrder: item.sortOrder ?? 0,
                  status: item.status === "DISABLED" ? "DISABLED" : "ACTIVE",
                }))),
              });
            }
            return;
          } catch {
            // Fall through to the reported error.
          }
        }
        if (!cancelled) {
          // Keep the last good tree visible; a transient reload failure must
          // not collapse the cascade and lose the operator's scroll position.
          setState((current) => ({ status: "error", items: current.items, error }));
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [fallbackService, reloadToken, service]);

  // Success and blocked-action notices are transient; keeping them pinned above
  // the cascade would shrink the tree and leave stale advice on screen.
  useEffect(() => {
    if (!notice) {
      return;
    }
    const timer = window.setTimeout(() => setNotice(undefined), 6_000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!deleteBlocked) {
      return;
    }
    const timer = window.setTimeout(() => setDeleteBlocked(false), 10_000);
    return () => window.clearTimeout(timer);
  }, [deleteBlocked]);

  const writable = canWrite && !state.readOnly;
  const byId = useMemo(() => new Map(state.items.map((item) => [item.id, item])), [state.items]);
  const nodes = useMemo<CategoryNode[]>(() => state.items.map((item) => ({
    id: item.id,
    ...(item.parentId ? { parentId: item.parentId } : {}),
    displayName: item.displayName,
    secondary: `${item.categoryKey} · ${copy.statuses[item.status]}`,
    sortOrder: item.sortOrder,
    status: item.status,
  })), [copy.statuses, state.items]);

  const replaceCategoryInState = useCallback((updated: ScaffoldCategory) => {
    setState((current) => ({
      ...current,
      items: sortScaffoldCategories(
        current.items.map((item) => (item.id === updated.id ? updated : item)),
      ),
    }));
  }, []);

  const patchCategorySortOrders = useCallback((patches: ReadonlyMap<string, number>) => {
    setState((current) => ({
      ...current,
      items: sortScaffoldCategories(
        current.items.map((item) => {
          const sortOrder = patches.get(item.id);
          return sortOrder === undefined ? item : { ...item, sortOrder };
        }),
      ),
    }));
  }, []);

  const removeCategoryFromState = useCallback((categoryId: string) => {
    setState((current) => ({
      ...current,
      items: current.items.filter((item) => item.id !== categoryId),
    }));
  }, []);

  const importErrorMessage = (code: keyof ApplicationCatalogMessages["categories"]["importErrors"]): string =>
    messages.categories.importErrors[code] ?? messages.categories.importInvalid;

  const handleImportFile = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setImportError(undefined);
    try {
      const plan = planCategoryImport(
        JSON.parse(await file.text()) as unknown,
        "scaffold-categories",
        state.items.map((category) => category.categoryKey),
      );
      if (plan.errors.length > 0) {
        setImportError(plan.errors.map(importErrorMessage).join(" "));
        return;
      }
      if (plan.items.length === 0) {
        setImportError(messages.categories.importInvalid);
        return;
      }
      setImportPlan(plan);
    } catch {
      setImportError(messages.categories.importInvalid);
    }
  };

  const runImport = async () => {
    if (!importPlan) {
      return;
    }
    setImporting(true);
    setImportError(undefined);
    const idByCode = new Map<string, string>();
    const createdIds: string[] = [];
    try {
      for (const item of importPlan.items) {
        const created = await service.createCategory({
          categoryKey: item.code,
          displayName: item.name,
          ...(item.parentCode && idByCode.has(item.parentCode)
            ? { parentId: idByCode.get(item.parentCode) }
            : {}),
          sortOrder: item.sortOrder,
          status: item.status === "disabled" ? "DISABLED" : "ACTIVE",
        });
        if (created?.id) {
          idByCode.set(item.code, created.id);
          createdIds.push(created.id);
        }
      }
      setImportPlan(undefined);
      setNotice(messages.categories.importSuccess);
      setReloadToken((token) => token + 1);
    } catch (error) {
      // Compensate deepest-first so a parent is never deleted before children.
      for (const id of [...createdIds].reverse()) {
        try {
          await service.deleteCategory(id);
        } catch {
          // Keep the original failure; a stuck rollback is reported below.
        }
      }
      setActionError(error);
      setImportError(messages.categories.importFailed);
      setReloadToken((token) => token + 1);
    } finally {
      setImporting(false);
    }
  };

  const failure = state.error ? resolveFailure(state.error, messages) : undefined;

  const initialPathIds = useMemo(
    () => buildPathIds(selectedCategoryId, state.items),
    [selectedCategoryId, state.items],
  );

  const handleSelect = useCallback((node: CategoryNode, path: readonly CategoryNode[]) => {
    setSelectedPath(path);
    // The locate target is a one-shot jump; keeping it would restore that path
    // after a reload instead of the operator's current position.
    setLocatePath([]);
    onCategorySelect?.(node.id);
  }, [onCategorySelect]);

  const locate = () => {
    const needle = locateQuery.trim().toLocaleLowerCase();
    if (!needle) {
      setLocateMiss(false);
      return;
    }
    const match = state.items.find((item) =>
      item.displayName.toLocaleLowerCase().includes(needle)
      || item.categoryKey.toLocaleLowerCase().includes(needle));
    if (!match) {
      setLocateMiss(true);
      return;
    }
    const path: string[] = [];
    let current: ScaffoldCategory | undefined = match;
    while (current) {
      path.unshift(current.id);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
    setLocatePath(path);
    setLocateKey((key) => key + 1);
    setLocateMiss(false);
  };

  /**
   * The loaded taxonomy is the complete tree, so a child check is accurate.
   * The delete command remains the final authority; this only avoids opening a
   * dialog that the backend is guaranteed to reject.
   */
  const requestDelete = (category: ScaffoldCategory) => {
    setActionError(undefined);
    if (state.items.some((candidate) => candidate.parentId === category.id)) {
      setDeleteTarget(undefined);
      setDeleteBlocked(true);
      return;
    }
    setDeleteBlocked(false);
    setDialogError(undefined);
    setDeleteTarget(category);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    const deleted = deleteTarget;
    setDeleting(true);
    setDialogError(undefined);
    try {
      await service.deleteCategory(deleted.id);
      removeCategoryFromState(deleted.id);
      setDeleteTarget(undefined);
      if (selectedCategoryId === deleted.id || selectedPath.some((node) => node.id === deleted.id)) {
        setSelectedPath([]);
        onCategorySelect?.(undefined);
      }
      setNotice(messages.scaffoldCategories.form.saved);
    } catch (error) {
      setDialogError(error);
    } finally {
      setDeleting(false);
    }
  };

  const moveSibling = async (category: ScaffoldCategory, direction: "up" | "down") => {
    const siblings = state.items
      .filter((item) => (item.parentId ?? "") === (category.parentId ?? ""))
      .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0) || left.categoryKey.localeCompare(right.categoryKey));
    const index = siblings.findIndex((item) => item.id === category.id);
    const target = siblings[index + (direction === "up" ? -1 : 1)];
    if (!target) {
      return;
    }
    const patches = new Map<string, number>();
    if ((target.sortOrder ?? 0) === (category.sortOrder ?? 0)) {
      // Tied positions cannot be swapped reliably; reindex the whole sibling
      // group in one pass, matching the application-category page.
      siblings.forEach((sibling, siblingIndex) => {
        const sortOrder = (siblingIndex + 1) * 10;
        if ((sibling.sortOrder ?? 0) !== sortOrder) {
          patches.set(sibling.id, sortOrder);
        }
      });
    } else {
      patches.set(category.id, target.sortOrder ?? 0);
      patches.set(target.id, category.sortOrder ?? 0);
    }
    if (patches.size === 0) {
      return;
    }
    try {
      for (const [id, sortOrder] of patches) {
        const sibling = byId.get(id);
        if (!sibling) {
          continue;
        }
        await service.updateCategory(id, scaffoldCategoryUpdateInput(sibling, { sortOrder }));
      }
      patchCategorySortOrders(patches);
      setActionError(undefined);
    } catch (error) {
      setActionError(error);
      setReloadToken((token) => token + 1);
    }
  };

  const toggleStatus = async (category: ScaffoldCategory) => {
    try {
      const updated = await service.updateCategory(category.id, scaffoldCategoryUpdateInput(category, {
        status: category.status === "ACTIVE" ? "DISABLED" : "ACTIVE",
      }));
      if (updated) {
        replaceCategoryInState(updated);
      } else {
        setReloadToken((token) => token + 1);
      }
      setActionError(undefined);
    } catch (error) {
      setActionError(error);
    }
  };

  const reorderSiblings = async (    dragged: CategoryNode,
    target: CategoryNode,
    position: "before" | "after",
  ) => {
    const draggedCategory = byId.get(dragged.id);
    const targetCategory = byId.get(target.id);
    if (
      !draggedCategory
      || !targetCategory
      || (draggedCategory.parentId ?? "") !== (targetCategory.parentId ?? "")
    ) {
      return;
    }
    const siblings = state.items
      .filter((item) => (item.parentId ?? "") === (draggedCategory.parentId ?? ""))
      .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0) || left.categoryKey.localeCompare(right.categoryKey))
      .filter((item) => item.id !== draggedCategory.id);
    const targetIndex = siblings.findIndex((item) => item.id === targetCategory.id);
    if (targetIndex < 0) {
      return;
    }
    siblings.splice(targetIndex + (position === "after" ? 1 : 0), 0, draggedCategory);
    const patches = new Map<string, number>();
    siblings.forEach((sibling, siblingIndex) => {
      const sortOrder = (siblingIndex + 1) * 10;
      if ((sibling.sortOrder ?? 0) !== sortOrder) {
        patches.set(sibling.id, sortOrder);
      }
    });
    if (patches.size === 0) {
      return;
    }
    try {
      for (const [id, sortOrder] of patches) {
        const sibling = byId.get(id);
        if (!sibling) {
          continue;
        }
        await service.updateCategory(id, scaffoldCategoryUpdateInput(sibling, { sortOrder }));
      }
      patchCategorySortOrders(patches);
      setActionError(undefined);
    } catch (error) {
      setActionError(error);
      setReloadToken((token) => token + 1);
    }
  };

  const cascadeLabels = messages.categories.cascade;

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-hidden" data-app-center-panel="scaffold-categories">
      <input
        accept=".json,application/json"
        className="hidden"
        onChange={(event) => {
          void handleImportFile(event.target.files?.[0]);
          event.currentTarget.value = "";
        }}
        ref={importInputRef}
        type="file"
      />

      <AppCenterListHeader
        actions={(
          <>
            <Button onClick={() => importInputRef.current?.click()} type="button" variant="outline">
              {messages.categories.importAction}
            </Button>
            <Button
              disabled={state.items.length === 0}
              onClick={() => {
                const document = buildScaffoldCategoryExport(state.items);
                downloadJsonDocument(
                  document,
                  `scaffold-categories-${new Date().toISOString().slice(0, 10)}.json`,
                );
              }}
              type="button"
              variant="outline"
            >
              <Download className="h-4 w-4" />
              {messages.categories.exportAction}
            </Button>
            <AppCenterRefreshButton
              busy={state.status === "loading"}
              label={messages.refresh}
              onRefresh={() => setReloadToken((token) => token + 1)}
            />
          </>
        )}
        description={copy.description}
        title={(
          <span className="flex items-center gap-2">
            <FolderTree className="h-4 w-4" />
            {copy.title}
          </span>
        )}
        toolbar={(
          <>
            <div className="relative w-full min-w-0 sm:w-64">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sdk-color-text-muted)]" />
              <Input
                aria-label={cascadeLabels.locatePlaceholder}
                className="pl-9"
                onChange={(event) => setLocateQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    locate();
                  }
                }}
                placeholder={cascadeLabels.locatePlaceholder}
                value={locateQuery}
              />
            </div>
            <Button onClick={locate} size="sm" type="button" variant="outline">
              {cascadeLabels.locateAction}
            </Button>
            {locateMiss ? (
              <span className="text-xs text-[var(--sdk-color-state-danger)]">{cascadeLabels.locateEmpty}</span>
            ) : null}
          </>
        )}
      />

      <p className="text-xs text-[var(--sdk-color-text-muted)]">{cascadeLabels.depthHint}</p>

      {notice ? <StatusNotice tone="success">{notice}</StatusNotice> : null}
      {state.readOnly ? <StatusNotice tone="default">{copy.readonlyNotice}</StatusNotice> : null}
      {failure ? (
        <StatusNotice tone="danger">
          <span className="flex flex-wrap items-center gap-3">
            <span>{failure}</span>
            <Button onClick={() => setReloadToken((token) => token + 1)} size="sm" type="button" variant="outline">
              {messages.retry}
            </Button>
          </span>
        </StatusNotice>
      ) : null}
      {actionError ? (
        <StatusNotice tone="danger">{messages.scaffoldCategories.loadError}</StatusNotice>
      ) : null}
      {deleteBlocked ? (
        <StatusNotice tone="danger">{copy.delete.blockedChildren}</StatusNotice>
      ) : null}
      {importError ? <StatusNotice tone="danger">{importError}</StatusNotice> : null}

      {selectedPath.length > 0 ? (
        <p className="truncate text-xs text-[var(--sdk-color-text-muted)]" aria-label={copy.title}>
          {selectedPath.map((node) => node.displayName).join(" → ")}
        </p>
      ) : null}

      <CascadeCategoryManager
        actions={{
          reorder: (dragged, target, position) => {
            void reorderSiblings(dragged, target, position);
          },
          create: (level, parent) => {
            if (!writable) {
              return null;
            }
            if (level === 1) {
              return (
                <Button onClick={() => setFormTarget({})} size="sm" type="button" variant="ghost">
                  <Plus className="h-3.5 w-3.5" />
                  {cascadeLabels.addRoot}
                </Button>
              );
            }
            if (!parent) {
              return null;
            }
            return (
              <Button
                onClick={() => setFormTarget({ parentId: parent.id })}
                size="sm"
                type="button"
                variant="ghost"
              >
                <Plus className="h-3.5 w-3.5" />
                {cascadeLabels.addChild}
              </Button>
            );
          },
          node: (node, level) => {
            if (!writable) {
              return null;
            }
            const category = byId.get(node.id);
            if (!category) {
              return null;
            }
            return (
              <div data-application-row-actions>
                <CategoryItemActionsMenu
                  canAddChild={level < 5}
                  inactive={category.status !== "ACTIVE"}
                  labels={{
                    more: `${cascadeLabels.moreActions} ${node.displayName}`,
                    addChild: cascadeLabels.addChild,
                    edit: copy.form.editTitle,
                    moveUp: cascadeLabels.moveUp,
                    moveDown: cascadeLabels.moveDown,
                    activate: messages.categories.actions.activate,
                    deactivate: messages.categories.actions.deactivate,
                    delete: copy.deleteAction,
                  }}
                  onAddChild={() => setFormTarget({ parentId: category.id })}
                  onDelete={() => requestDelete(category)}
                  onEdit={() => setFormTarget({ category })}
                  onMoveDown={() => void moveSibling(category, "down")}
                  onMoveUp={() => void moveSibling(category, "up")}
                  onToggleStatus={() => void toggleStatus(category)}
                />
              </div>
            );
          },
        }}
        initialPathIds={locatePath.length > 0 ? locatePath : initialPathIds}
        items={nodes}
        key={locateKey}
        labels={{
          columnTitles: [
            cascadeLabels.level1,
            cascadeLabels.level2,
            cascadeLabels.level3,
            cascadeLabels.level4,
            cascadeLabels.level5,
          ],
          empty: cascadeLabels.empty,
          emptyColumn: cascadeLabels.emptyColumn,
          loading: cascadeLabels.loading,
          selectHint: cascadeLabels.selectHint,
          dragHint: cascadeLabels.dragHint,
        }}
        loading={state.status === "loading" && state.items.length === 0}
        maxDepth={5}
        onSelect={handleSelect}
      />

      <AppCenterSummaryFooter
        countText={templateMessage(copy.countTemplate, { count: String(state.items.length) })}
      />

      {formTarget ? (
        <ScaffoldCategoryFormDrawer
          categories={state.items}
          {...(formTarget.category ? { category: formTarget.category } : {})}
          {...(formTarget.parentId ? { initialParentId: formTarget.parentId } : {})}
          messages={messages}
          onClose={() => setFormTarget(undefined)}
          onSaved={(saved) => {
            setNotice(messages.scaffoldCategories.form.saved);
            if (!saved) {
              setReloadToken((token) => token + 1);
              return;
            }
            setState((current) => {
              const exists = current.items.some((item) => item.id === saved.id);
              const items = exists
                ? current.items.map((item) => (item.id === saved.id ? saved : item))
                : [...current.items, saved];
              return { ...current, status: "ready", items: sortScaffoldCategories(items) };
            });
          }}
          service={service}
        />
      ) : null}

      <ConfirmDialog
        closeOnConfirm={false}
        confirmLabel={importing ? messages.categories.importing : messages.categories.importConfirm}
        confirmLoading={importing}
        description={messages.categories.importDescription.replace("{count}", String(importPlan?.items.length ?? 0))}
        onConfirm={() => {
          void runImport();
        }}
        onOpenChange={(open) => {
          if (!open && !importing) {
            setImportPlan(undefined);
            setImportError(undefined);
          }
        }}
        open={Boolean(importPlan)}
        title={messages.categories.importTitle}
      />

      <ConfirmDialog
        closeOnConfirm={false}
        confirmLabel={deleting ? copy.delete.deleting : copy.delete.confirm}
        confirmLoading={deleting}
        description={(
          <span className="space-y-2">
            <span className="block">{copy.delete.description}</span>
            {dialogError ? (
              <span className="block font-medium text-[var(--sdk-color-state-danger)]">
                {deleteError(dialogError, messages)}
              </span>
            ) : null}
          </span>
        )}
        onConfirm={() => {
          void confirmDelete();
        }}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setDeleteTarget(undefined);
            setDialogError(undefined);
          }
        }}
        open={Boolean(deleteTarget)}
        title={copy.delete.title}
        tone="danger"
      />
    </section>
  );
}

function resolveFailure(error: unknown, messages: ApplicationCatalogMessages): string {
  if (isApplicationScaffoldAdminForbidden(error)) {
    return messages.scaffoldCategories.forbidden;
  }
  if (isApplicationScaffoldAdminUnavailable(error)) {
    return messages.scaffoldCategories.unavailable;
  }
  return messages.scaffoldCategories.loadError;
}

/** Full update payload so a sort/status change never drops the other fields. */
function scaffoldCategoryUpdateInput(
  category: ScaffoldCategory,
  overrides: Partial<ScaffoldCategoryInput>,
): ScaffoldCategoryInput {
  return {
    categoryKey: category.categoryKey,
    displayName: category.displayName,
    ...(category.description ? { description: category.description } : {}),
    ...(category.parentId ? { parentId: category.parentId } : {}),
    sortOrder: category.sortOrder,
    status: category.status === "DISABLED" ? "DISABLED" : "ACTIVE",
    ...overrides,
  };
}

/** Match the cascade's sibling ordering: sort order, then stable key. */
function sortScaffoldCategories(items: readonly ScaffoldCategory[]): readonly ScaffoldCategory[] {
  return [...items].sort(
    (left, right) =>
      (left.sortOrder ?? 0) - (right.sortOrder ?? 0)
      || left.categoryKey.localeCompare(right.categoryKey),
  );
}

function deleteError(error: unknown, messages: ApplicationCatalogMessages): string {
  if (isApplicationScaffoldAdminForbidden(error)) {
    return messages.scaffoldCategories.delete.forbidden;
  }
  if (isApplicationScaffoldAdminUnavailable(error)) {
    return messages.scaffoldCategories.form.unavailable;
  }
  if (error instanceof ApplicationScaffoldAdminServiceError && error.kind === "conflict") {
    return messages.scaffoldCategories.delete.blockedChildren;
  }
  return messages.scaffoldCategories.delete.error;
}

/** Ancestor-first ids for a deep link such as `?category=<id|categoryKey>`. */
function buildPathIds(
  categoryId: string | undefined,
  categories: readonly ScaffoldCategory[],
): readonly string[] {
  if (!categoryId) {
    return [];
  }
  const byId = new Map(categories.map((category) => [category.id, category]));
  const byKey = new Map(categories.map((category) => [category.categoryKey, category]));
  const path: string[] = [];
  const seen = new Set<string>();
  let current = byId.get(categoryId) ?? byKey.get(categoryId);
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    path.unshift(current.id);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return path;
}
