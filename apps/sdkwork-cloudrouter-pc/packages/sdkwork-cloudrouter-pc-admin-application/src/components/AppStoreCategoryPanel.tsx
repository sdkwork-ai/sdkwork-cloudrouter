import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams, useInRouterContext } from "react-router-dom";
import { Download, FolderTree, Plus, Search } from "lucide-react";
import {
  Button,
  ConfirmDialog,
  Input,
  StatusNotice,
} from "@sdkwork/ui-pc-react";
import {
  CascadeCategoryManager,
  type CascadeCategoryNode,
  type CascadeCategoryPagination,
} from "@sdkwork/cloudroutes-pc-commons";

import {
  AppCenterListHeader,
  AppCenterRefreshButton,
  AppCenterSummaryFooter,
} from "./AppCenterListShell";
import type { ApplicationCatalogMessages } from "../i18n";
import { templateMessage } from "../services/message-template";
import { AppStoreCategoryFormDrawer } from "../components/AppStoreCategoryFormDrawer";
import { CategoryItemActionsMenu } from "../components/CategoryItemActionsMenu";
import {
  getAppStoreCategoryService,
  isAppStoreCategoryConflict,
  isAppStoreCategoryForbidden,
  isAppStoreCategoryNotFound,
  isAppStoreCategoryUnavailable,
  nextCategoryStatus,
  resolveCategoryDisplayName,
} from "../services/appstore-categories";
import { sortCategories } from "../services/appstore-category-form";
import {
  buildAppStoreCategoryExport,
  downloadJsonDocument,
} from "../services/category-export";
import {
  planCategoryImport,
  type CategoryImportPlan,
} from "../services/category-import";
import type {
  AppStoreCategory,
  AppStoreCategoryService,
} from "../types/appstore-categories";

/** The backend clamps one category page to 200 rows. */
const PAGE_SIZE = 200;
/**
 * Safety bound while draining a column or scanning the full tree. A taxonomy
 * with 10k categories is already pathological; the bound keeps a broken cursor
 * from looping forever while still covering every realistic deployment.
 */
const MAX_CATEGORY_PAGES = 50;
/** Level map key for the root column (its parent is absent, not empty-string id). */
const ROOT_LEVEL_KEY = "";

type CategoryLevelStatus = "idle" | "loading" | "ready" | "error";

/**
 * One cascade column's cursor state.
 *
 * Columns are keyed by parent id (`""` for roots) and load independently, so a
 * level with thousands of children never blocks the rest of the tree.
 */
interface CategoryLevelState {
  items: readonly AppStoreCategory[];
  status: CategoryLevelStatus;
  hasMore: boolean;
  nextCursor?: string;
  error?: unknown;
  loaded: boolean;
}

function emptyLevel(status: CategoryLevelStatus = "idle"): CategoryLevelState {
  return { items: [], status, hasMore: false, loaded: false };
}

interface CategoryNode extends CascadeCategoryNode {
  id: string;
  displayName: string;
}

/** Cascade column level → the level-map key that column renders. */
function levelKeyFor(parent: CategoryNode | undefined, level: number): string | undefined {
  return level === 0 ? ROOT_LEVEL_KEY : parent?.id;
}

/**
 * App Store category management as a five-column cascade.
 *
 * The left column is the level-1 taxonomy; each following column shows the
 * children of the previous selection. Per-node and per-column action slots
 * cover create/edit/lifecycle/delete for any category and its children.
 */
export interface AppStoreCategoryPanelProps {
  messages: ApplicationCatalogMessages;
  service?: AppStoreCategoryService;
}

/**
 * App Store category management as a five-column cascade.
 *
 * The router-aware wrapper deep-links `?category=<id>`; the panel itself stays
 * usable outside a router (tests, embedded consoles).
 */
export function AppStoreCategoryPanel(props: AppStoreCategoryPanelProps) {
  const inRouter = useInRouterContext();
  return inRouter
    ? <RouterConnectedAppStoreCategoryPanel {...props} />
    : <AppStoreCategoryPanelContent {...props} />;
}

function RouterConnectedAppStoreCategoryPanel(props: AppStoreCategoryPanelProps) {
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
    <AppStoreCategoryPanelContent
      {...props}
      onCategorySelect={onCategorySelect}
      selectedCategoryId={selectedCategoryId}
    />
  );
}

function AppStoreCategoryPanelContent({
  messages,
  onCategorySelect,
  selectedCategoryId,
  service: injectedService,
}: AppStoreCategoryPanelProps & {
  selectedCategoryId?: string;
  onCategorySelect?: (id?: string) => void;
}) {
  const { i18n } = useTranslation();
  const locale = i18n.language || "zh-CN";
  const copy = messages.categories;
  const service = injectedService ?? getAppStoreCategoryService();
  const [levels, setLevels] = useState<Record<string, CategoryLevelState>>(() => ({
    [ROOT_LEVEL_KEY]: emptyLevel("loading"),
  }));
  const levelsRef = useRef(levels);
  levelsRef.current = levels;
  const inFlightLevels = useRef(new Set<string>());
  const allCategoriesRef = useRef<readonly AppStoreCategory[] | undefined>(undefined);
  const allCategoriesInFlight = useRef<Promise<readonly AppStoreCategory[]> | null>(null);
  const restoreAttempted = useRef(new Set<string>());
  const restoring = useRef(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [formTarget, setFormTarget] = useState<{ category?: AppStoreCategory; parentId?: string }>();
  const [formCategories, setFormCategories] = useState<readonly AppStoreCategory[]>();
  const [formLoading, setFormLoading] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState<AppStoreCategory>();
  const [deletePending, setDeletePending] = useState(false);
  const [deleteBlocked, setDeleteBlocked] = useState(false);
  const [deleteError, setDeleteError] = useState<unknown>();
  const [busyId, setBusyId] = useState<string>();
  const [actionError, setActionError] = useState<unknown>();
  const [notice, setNotice] = useState<string>();
  const [selectedPath, setSelectedPath] = useState<readonly CategoryNode[]>([]);
  const [locateQuery, setLocateQuery] = useState("");
  const [locatePath, setLocatePath] = useState<readonly string[]>([]);
  const [locateKey, setLocateKey] = useState(0);
  const [locateMiss, setLocateMiss] = useState(false);
  const [importPlan, setImportPlan] = useState<CategoryImportPlan>();
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string>();
  const importInputRef = useRef<HTMLInputElement>(null);

  // Success and blocked-action notices are transient by nature; leaving them
  // pinned above the cascade pushes the tree down and keeps stale advice on
  // screen after the operator has already acted on it.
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

  /** Commit one level page to state; returns the sorted rows for sequential callers. */
  const applyLevelPage = useCallback((
    key: string,
    items: readonly AppStoreCategory[],
    page: { hasMore: boolean; nextCursor?: string },
  ): readonly AppStoreCategory[] => {
    const sorted = sortCategories(items, locale);
    setLevels((current) => ({
      ...current,
      [key]: {
        items: sorted,
        status: "ready",
        hasMore: page.hasMore,
        ...(page.nextCursor ? { nextCursor: page.nextCursor } : {}),
        loaded: true,
      },
    }));
    return sorted;
  }, [locale]);

  /**
   * Fetch one cursor page for a single column.
   *
   * The host owns per-column pagination: the root scope (`rootOnly`) and each
   * selected parent are independent cursors, so scrolling one level never
   * advances another.
   */
  const loadLevel = useCallback(async (
    key: string,
    input: { parentId?: string; rootOnly?: boolean; cursor?: string; reset?: boolean },
  ): Promise<void> => {
    if (inFlightLevels.current.has(key)) {
      return;
    }
    inFlightLevels.current.add(key);
    setLevels((current) => {
      const base = current[key] ?? emptyLevel();
      return {
        ...current,
        [key]: { ...base, status: "loading", error: undefined },
      };
    });
    try {
      const page = await service.list({
        pageSize: PAGE_SIZE,
        ...(input.parentId ? { parentId: input.parentId } : {}),
        ...(input.parentId ? {} : input.rootOnly ? { rootOnly: true } : {}),
        ...(input.cursor ? { cursor: input.cursor } : {}),
      });
      const next = page.nextCursor;
      const baseItems = input.reset ? [] : (levelsRef.current[key]?.items ?? []);
      const merged = new Map<string, AppStoreCategory>();
      for (const item of baseItems) {
        merged.set(item.id, item);
      }
      for (const item of page.items) {
        merged.set(item.id, item);
      }
      const hasMore = page.hasMore
        && page.items.length > 0
        && Boolean(next)
        && next !== input.cursor;
      applyLevelPage(key, [...merged.values()], {
        hasMore,
        ...(hasMore && next ? { nextCursor: next } : {}),
      });
    } catch (error: unknown) {
      setLevels((current) => {
        const base = current[key] ?? emptyLevel();
        return {
          ...current,
          [key]: { ...base, status: "error", error },
        };
      });
    } finally {
      inFlightLevels.current.delete(key);
    }
  }, [applyLevelPage, service]);

  // Refresh every level the operator has already opened. Keeping the keys (and
  // their rows) avoids resetting the cascade selection; each page is re-fetched
  // and replaced once it arrives.
  useEffect(() => {
    restoreAttempted.current.clear();
    allCategoriesRef.current = undefined;
    const activeKeys = Object.keys(levelsRef.current);
    const keys = activeKeys.length > 0 ? activeKeys : [ROOT_LEVEL_KEY];
    setLevels((current) => {
      const next: Record<string, CategoryLevelState> = {};
      for (const key of keys) {
        next[key] = { ...(current[key] ?? emptyLevel()), status: "loading", error: undefined };
      }
      return next;
    });
    for (const key of keys) {
      void loadLevel(
        key,
        key === ROOT_LEVEL_KEY
          ? { rootOnly: true, reset: true }
          : { parentId: key, reset: true },
      );
    }
  }, [loadLevel, locale, reloadToken, service]);

  /** Unique rows across every loaded column, including seeded deep-link nodes. */
  const loadedCategories = useMemo(() => {
    const merged = new Map<string, AppStoreCategory>();
    for (const level of Object.values(levels)) {
      for (const item of level.items) {
        merged.set(item.id, item);
      }
    }
    return sortCategories([...merged.values()], locale);
  }, [levels, locale]);

  const categoriesById = useMemo(
    () => new Map(loadedCategories.map((category) => [category.id, category])),
    [loadedCategories],
  );

  const nodes = useMemo<CategoryNode[]>(() => loadedCategories.map((category) => ({
    id: category.id,
    ...(category.parentId ? { parentId: category.parentId } : {}),
    displayName: resolveCategoryDisplayName(category, locale) ?? category.code,
    secondary: `${category.code} · ${copy.statuses[category.status]}`,
    sortOrder: category.sortOrder,
    status: category.status,
  })), [copy.statuses, loadedCategories, locale]);

  const initialPathIds = useMemo(
    () => buildPathIds(selectedCategoryId, loadedCategories),
    [loadedCategories, selectedCategoryId],
  );

  const handleSelect = useCallback((node: CategoryNode, path: readonly CategoryNode[]) => {
    setSelectedPath(path);
    // The locate target is a one-shot jump; keeping it would restore that path
    // after any later reload instead of the operator's current position.
    setLocatePath([]);
    onCategorySelect?.(node.id);
    // Preload the next column. The cascade caps the tree at five levels, so a
    // fifth-level node has nothing below it to load.
    if (path.length < 5
      && !levelsRef.current[node.id]?.loaded
      && !inFlightLevels.current.has(node.id)) {
      void loadLevel(node.id, { parentId: node.id, reset: true });
    }
  }, [loadLevel, onCategorySelect]);

  /**
   * Delete preflight.
   *
   * The cascade only holds the pages the operator opened, so the visible rows
   * are not proof that a node is a leaf. Ask the authoritative level query for
   * one row before opening the confirm dialog; a failed probe falls through to
   * the delete command, whose own guard remains the final authority.
   */
  const requestDelete = async (category: AppStoreCategory) => {
    setActionError(undefined);
    if (loadedCategories.some((candidate) => candidate.parentId === category.id)) {
      setDeleteBlocked(true);
      return;
    }
    setBusyId(category.id);
    try {
      const children = await service.list({ parentId: category.id, pageSize: 1 });
      if (children.items.length > 0) {
        setDeleteBlocked(true);
        return;
      }
      setDeleteBlocked(false);
      setDeleteError(undefined);
      setDeletingCategory(category);
    } catch {
      setDeleteBlocked(false);
      setDeleteError(undefined);
      setDeletingCategory(category);
    } finally {
      setBusyId(undefined);
    }
  };

  /**
   * Full taxonomy scan for the operations that cannot work on one page:
   * locate, export, import conflict checks, the parent picker, and deep-link
   * restoration. The result is cached until a mutation invalidates it.
   */
  const loadAllCategories = useCallback(async (): Promise<readonly AppStoreCategory[]> => {
    if (allCategoriesRef.current) {
      return allCategoriesRef.current;
    }
    if (allCategoriesInFlight.current) {
      return allCategoriesInFlight.current;
    }
    const request = (async () => {
      setScanning(true);
      try {
        const merged = new Map<string, AppStoreCategory>();
        let cursor: string | undefined;
        for (let page = 0; page < MAX_CATEGORY_PAGES; page += 1) {
          const result = await service.list({
            pageSize: PAGE_SIZE,
            ...(cursor ? { cursor } : {}),
          });
          for (const item of result.items) {
            merged.set(item.id, item);
          }
          const next = result.nextCursor;
          if (!result.hasMore || !next || next === cursor || result.items.length === 0) {
            break;
          }
          cursor = next;
        }
        const items = sortCategories([...merged.values()], locale);
        allCategoriesRef.current = items;
        return items;
      } finally {
        setScanning(false);
      }
    })();
    allCategoriesInFlight.current = request;
    try {
      return await request;
    } finally {
      allCategoriesInFlight.current = null;
    }
  }, [locale, service]);

  const invalidateAllCategories = useCallback(() => {
    allCategoriesRef.current = undefined;
  }, []);

  /** One page for a column, used while restoring a deep-link path. */
  const ensureLevelLoaded = useCallback(async (
    key: string,
  ): Promise<{ items: readonly AppStoreCategory[]; hasMore: boolean; nextCursor?: string }> => {
    const current = levelsRef.current[key];
    if (current?.loaded) {
      return {
        items: current.items,
        hasMore: current.hasMore,
        ...(current.nextCursor ? { nextCursor: current.nextCursor } : {}),
      };
    }
    const page = await service.list({
      pageSize: PAGE_SIZE,
      ...(key === ROOT_LEVEL_KEY ? { rootOnly: true } : { parentId: key }),
    });
    const next = page.nextCursor;
    const hasMore = page.hasMore && page.items.length > 0 && Boolean(next);
    const items = applyLevelPage(key, page.items, {
      hasMore,
      ...(hasMore && next ? { nextCursor: next } : {}),
    });
    return {
      items,
      hasMore,
      ...(hasMore && next ? { nextCursor: next } : {}),
    };
  }, [applyLevelPage, service]);

  /**
   * Make every node of an ancestor path visible in its column.
   *
   * Only the first page of each ancestor is requested; a target that sits past
   * that page is seeded into the column (sorted into place) and the normal
   * load-more control fills the gap.
   */
  const expandPath = useCallback(async (
    pathIds: readonly string[],
    categories: readonly AppStoreCategory[],
  ): Promise<void> => {
    const byId = new Map(categories.map((category) => [category.id, category]));
    for (const [index, id] of pathIds.entries()) {
      const node = byId.get(id);
      if (!node) {
        continue;
      }
      const parentKey = index === 0 ? ROOT_LEVEL_KEY : pathIds[index - 1] as string;
      const level = await ensureLevelLoaded(parentKey);
      if (!level.items.some((item) => item.id === node.id)) {
        applyLevelPage(parentKey, [...level.items, node], {
          hasMore: level.hasMore,
          ...(level.nextCursor ? { nextCursor: level.nextCursor } : {}),
        });
      }
    }
  }, [applyLevelPage, ensureLevelLoaded]);

  // Restore a `?category=` deep link once the root level is available. A node
  // on a later page needs the full scan to discover its ancestors; the attempt
  // set stops a missing id from re-scanning on every render.
  useEffect(() => {
    if (!selectedCategoryId) {
      return;
    }
    const rootLevel = levels[ROOT_LEVEL_KEY];
    if (!rootLevel?.loaded || rootLevel.status === "loading") {
      return;
    }
    const normalized = selectedCategoryId.trim().toLowerCase();
    const present = loadedCategories.some((category) =>
      category.id === selectedCategoryId
      || category.code.trim().toLowerCase() === normalized);
    if (present || restoring.current || restoreAttempted.current.has(selectedCategoryId)) {
      return;
    }
    restoreAttempted.current.add(selectedCategoryId);
    restoring.current = true;
    void (async () => {
      try {
        const all = await loadAllCategories();
        const path = buildPathIds(selectedCategoryId, all);
        if (path.length === 0) {
          onCategorySelect?.(undefined);
          return;
        }
        await expandPath(path, all);
        setLocatePath(path);
        setLocateKey((key) => key + 1);
      } catch (error: unknown) {
        setActionError(error);
      } finally {
        restoring.current = false;
      }
    })();
  }, [
    expandPath,
    loadAllCategories,
    loadedCategories,
    levels,
    onCategorySelect,
    selectedCategoryId,
  ]);

  const locate = async () => {
    const needle = locateQuery.trim().toLocaleLowerCase();
    if (!needle) {
      setLocateMiss(false);
      return;
    }
    setLocateMiss(false);
    try {
      const all = await loadAllCategories();
      const match = all.find((category) =>
        (resolveCategoryDisplayName(category, locale) ?? category.code).toLocaleLowerCase().includes(needle)
        || category.code.toLocaleLowerCase().includes(needle));
      if (!match) {
        setLocateMiss(true);
        return;
      }
      const path = buildPathIds(match.id, all);
      await expandPath(path, all);
      setLocatePath(path);
      setLocateKey((key) => key + 1);
    } catch (error: unknown) {
      setActionError(error);
    }
  };

  const reload = () => setReloadToken((token) => token + 1);
  const reloadLevel = async (parentId?: string) => {
    await loadLevel(
      parentId ?? ROOT_LEVEL_KEY,
      parentId ? { parentId, reset: true } : { rootOnly: true, reset: true },
    );
  };

  /** Rewrite a sibling group to 10/20/30…; only changed rows are written. */
  const persistSiblingOrder = async (siblings: readonly AppStoreCategory[]) => {
    for (const [index, sibling] of siblings.entries()) {
      const sortOrder = (index + 1) * 10;
      if (sibling.sortOrder !== sortOrder) {
        await service.update(sibling.id, { sortOrder });
      }
    }
  };

  /**
   * Drain one sibling group before reorder/move math.
   *
   * A visible column may hold only the first page; swapping against a row that
   * is not loaded yet would rewrite the wrong orders. Loading starts from the
   * column's current cursor, so an already-complete group costs no request.
   */
  const loadAllChildren = async (parentId?: string): Promise<readonly AppStoreCategory[]> => {
    const key = parentId ?? ROOT_LEVEL_KEY;
    const loaded = levelsRef.current[key];
    let items: AppStoreCategory[] = loaded?.loaded ? [...loaded.items] : [];
    let cursor = loaded?.loaded ? loaded.nextCursor : undefined;
    let hasMore = loaded?.loaded ? loaded.hasMore : true;
    let guard = 0;
    while (hasMore && guard < MAX_CATEGORY_PAGES) {
      const page = await service.list({
        pageSize: PAGE_SIZE,
        ...(parentId ? { parentId } : { rootOnly: true }),
        ...(cursor ? { cursor } : {}),
      });
      const merged = new Map(items.map((item) => [item.id, item]));
      for (const item of page.items) {
        merged.set(item.id, item);
      }
      items = sortCategories([...merged.values()], locale);
      const next = page.nextCursor;
      hasMore = page.hasMore && page.items.length > 0 && Boolean(next) && next !== cursor;
      cursor = hasMore ? next : undefined;
      guard += 1;
    }
    return applyLevelPage(key, items, {
      hasMore,
      ...(hasMore && cursor ? { nextCursor: cursor } : {}),
    });
  };

  const applyLifecycle = async (category: AppStoreCategory) => {
    setBusyId(category.id);
    setActionError(undefined);
    try {
      const updated = await service.update(category.id, {
        status: nextCategoryStatus(category.status),
      });
      invalidateAllCategories();
      if (updated) {
        // Status-only writes do not move the row between pages; patching the
        // loaded columns keeps the operator's scroll position and avoids a
        // full page-1 reload.
        setLevels((current) => replaceCategoryInLevels(current, updated, locale));
      } else {
        await reloadLevel(category.parentId);
      }
    } catch (error) {
      setActionError(error);
    } finally {
      setBusyId(undefined);
    }
  };

  /** Swap with the adjacent sibling by trading sortOrder values. */
  const moveSibling = async (category: AppStoreCategory, direction: "up" | "down") => {
    setBusyId(category.id);
    setActionError(undefined);
    try {
      const siblings = await loadAllChildren(category.parentId);
      const index = siblings.findIndex((item) => item.id === category.id);
      if (index < 0) {
        return;
      }
      const current = siblings[index] as AppStoreCategory;
      const targetIndex = index + (direction === "up" ? -1 : 1);
      const target = siblings[targetIndex];
      if (!target) {
        return;
      }
      if (target.sortOrder === current.sortOrder) {
        // Equal sort values make a single +/-1 write ambiguous: it can leave
        // the pair in the same visual order (three-way ties). Rewrite the
        // whole sibling group in the visible order instead.
        const ordered = [...siblings];
        ordered.splice(index, 1);
        ordered.splice(targetIndex, 0, current);
        await persistSiblingOrder(ordered);
        applyLevelPage(
          category.parentId ?? ROOT_LEVEL_KEY,
          ordered.map((item, position) => ({ ...item, sortOrder: (position + 1) * 10 })),
          { hasMore: false },
        );
      } else {
        await service.update(current.id, { sortOrder: target.sortOrder });
        await service.update(target.id, { sortOrder: current.sortOrder });
        applyLevelPage(
          category.parentId ?? ROOT_LEVEL_KEY,
          siblings.map((item) => {
            if (item.id === current.id) {
              return { ...item, sortOrder: target.sortOrder };
            }
            if (item.id === target.id) {
              return { ...item, sortOrder: current.sortOrder };
            }
            return item;
          }),
          { hasMore: false },
        );
      }
      invalidateAllCategories();
    } catch (error) {
      setActionError(error);
      // A half-applied swap leaves the tree inconsistent with the UI; reload
      // the authoritative rows instead of keeping the optimistic order.
      await reloadLevel(category.parentId);
    } finally {
      setBusyId(undefined);
    }
  };

  /** Drag-and-drop reorder: reindex the whole sibling group to keep gaps. */
  const reorderSiblings = async (
    dragged: CategoryNode,
    target: CategoryNode,
    position: "before" | "after",
  ) => {
    const draggedCategory = categoriesById.get(dragged.id);
    const targetCategory = categoriesById.get(target.id);
    if (
      !draggedCategory
      || !targetCategory
      || (draggedCategory.parentId ?? "") !== (targetCategory.parentId ?? "")
    ) {
      return;
    }
    setBusyId(draggedCategory.id);
    setActionError(undefined);
    try {
      const siblings = await loadAllChildren(draggedCategory.parentId);
      const current = siblings.find((item) => item.id === draggedCategory.id);
      const targetCurrent = siblings.find((item) => item.id === targetCategory.id);
      if (!current || !targetCurrent) {
        return;
      }
      const reordered = siblings.filter((item) => item.id !== current.id);
      const targetIndex = reordered.findIndex((item) => item.id === targetCurrent.id);
      if (targetIndex < 0) {
        return;
      }
      reordered.splice(targetIndex + (position === "after" ? 1 : 0), 0, current);
      await persistSiblingOrder(reordered);
      applyLevelPage(
        draggedCategory.parentId ?? ROOT_LEVEL_KEY,
        reordered.map((item, position) => ({ ...item, sortOrder: (position + 1) * 10 })),
        { hasMore: false },
      );
      invalidateAllCategories();
    } catch (error) {
      setActionError(error);
      await reloadLevel(draggedCategory.parentId);
    } finally {
      setBusyId(undefined);
    }
  };

  const confirmDelete = async () => {
    const target = deletingCategory;
    if (!target) {
      return;
    }
    setDeletePending(true);
    setDeleteError(undefined);
    try {
      await service.update(target.id, { status: "deleted" });
      setDeletingCategory(undefined);
      // The cascade prunes its own path on reload; drop the breadcrumb and the
      // stale `?category=` selection with it instead of showing a deleted path.
      if (selectedPath.some((node) => node.id === target.id)) {
        setSelectedPath([]);
        onCategorySelect?.(undefined);
      }
      invalidateAllCategories();
      // The backend excludes soft-deleted rows from every list; drop the row
      // locally so the other pages and the scroll position stay intact.
      setLevels((current) => withoutCategory(current, target.id));
    } catch (error) {
      setDeleteError(error);
    } finally {
      setDeletePending(false);
    }
  };

  const importErrorMessage = (code: keyof ApplicationCatalogMessages["categories"]["importErrors"]): string =>
    copy.importErrors[code] ?? copy.importInvalid;

  const handleImportFile = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setImportError(undefined);
    try {
      const all = await loadAllCategories();
      const plan = planCategoryImport(
        JSON.parse(await file.text()) as unknown,
        "appstore-categories",
        all.map((category) => category.code),
      );
      if (plan.errors.length > 0) {
        setImportError(plan.errors.map(importErrorMessage).join(" "));
        return;
      }
      if (plan.items.length === 0) {
        setImportError(copy.importInvalid);
        return;
      }
      setImportPlan(plan);
    } catch {
      setImportError(copy.importInvalid);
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
        const parentId = item.parentCode ? idByCode.get(item.parentCode) : undefined;
        if (item.parentCode && !parentId) {
          // The plan emits parents before children and skips invalid subtrees;
          // a missing parent here means the plan/order is corrupt. Abort and
          // roll back instead of creating an orphan at depth > 1.
          throw new Error(`Unresolved parent category: ${item.parentCode}`);
        }
        const created = await service.create({
          code: item.code,
          ...(parentId ? { parentId } : {}),
          // A child's level is derived by the backend from its parent; sending
          // the structural depth too would reject the import whenever legacy
          // rows carry an already-inconsistent level. Root depth is 1.
          ...(parentId ? {} : { level: item.depth }),
          sortOrder: item.sortOrder,
          localizations: item.localizations ?? [{ locale: "zh-CN", displayName: item.name }],
        });
        idByCode.set(item.code, created.id);
        createdIds.push(created.id);
        if (item.status === "inactive") {
          await service.update(created.id, { status: "inactive" });
        }
      }
      setImportPlan(undefined);
      setNotice(copy.importSuccess);
      invalidateAllCategories();
      reload();
    } catch (error) {
      // Compensate deepest-first so parents are never deleted before children.
      for (const id of [...createdIds].reverse()) {
        try {
          await service.update(id, { status: "deleted" });
        } catch {
          // Keep the original failure; a stuck rollback is reported below.
        }
      }
      setActionError(error);
      setImportError(copy.importFailed);
      invalidateAllCategories();
      reload();
    } finally {
      setImporting(false);
    }
  };

  /**
   * The editor needs every category for the parent picker and for
   * `nextSortOrder`, so the drawer opens only after the full scan settles.
   * Reusing the cached scan keeps the second open instant.
   */
  const openForm = async (target: { category?: AppStoreCategory; parentId?: string }) => {
    setActionError(undefined);
    if (!allCategoriesRef.current) {
      setFormLoading(true);
      try {
        await loadAllCategories();
      } catch (error: unknown) {
        setActionError(error);
        return;
      } finally {
        setFormLoading(false);
      }
    }
    setFormCategories(allCategoriesRef.current);
    setFormTarget(target);
  };

  const exportCategories = async () => {
    setExporting(true);
    setActionError(undefined);
    try {
      const all = await loadAllCategories();
      const document = buildAppStoreCategoryExport(
        all,
        (category) => resolveCategoryDisplayName(category, locale) ?? category.code,
      );
      downloadJsonDocument(
        document,
        `appstore-categories-${new Date().toISOString().slice(0, 10)}.json`,
      );
    } catch (error: unknown) {
      setActionError(error);
    } finally {
      setExporting(false);
    }
  };

  const pagination = useMemo<CascadeCategoryPagination<CategoryNode>>(() => ({
    hasMore: (parent, level) => {
      const key = levelKeyFor(parent, level);
      return key !== undefined && Boolean(levels[key]?.hasMore);
    },
    loading: (parent, level) => {
      const key = levelKeyFor(parent, level);
      return key !== undefined && levels[key]?.status === "loading";
    },
    error: (parent, level) => {
      const key = levelKeyFor(parent, level);
      if (key === undefined) {
        return undefined;
      }
      const levelState = levels[key];
      if (levelState?.status !== "error" || levelState.error === undefined) {
        return undefined;
      }
      // The root column's first-page failure already has the global notice and
      // retry button above the cascade; rendering it here too duplicates it.
      if (level === 0 && levelState.items.length === 0) {
        return undefined;
      }
      return categoryFailureMessage(levelState.error, copy, messages);
    },
    loadMore: copy.loadMore,
    loadingLabel: copy.loadingMore,
    retry: messages.retry,
    onLoadMore: (parent, level) => {
      const key = levelKeyFor(parent, level);
      if (key === undefined) {
        return;
      }
      const levelState = levels[key];
      if (!levelState?.nextCursor || levelState.status === "loading") {
        return;
      }
      void loadLevel(key, {
        ...(parent?.id ? { parentId: parent.id } : { rootOnly: true }),
        cursor: levelState.nextCursor,
      });
    },
    onRetry: (parent, level) => {
      const key = levelKeyFor(parent, level);
      if (key === undefined) {
        return;
      }
      const levelState = levels[key];
      void loadLevel(key, {
        ...(parent?.id ? { parentId: parent.id } : { rootOnly: true }),
        ...(levelState?.nextCursor && levelState.items.length > 0
          ? { cursor: levelState.nextCursor }
          : { reset: true }),
      });
    },
  }), [copy, levels, loadLevel, messages]);

  const rootLevel = levels[ROOT_LEVEL_KEY] ?? emptyLevel();
  const failure = rootLevel.status === "error" && rootLevel.items.length === 0
    ? categoryFailureMessage(rootLevel.error, copy, messages)
    : undefined;
  const actionFailure = actionError ? actionFailureMessage(actionError, copy) : undefined;
  const deleteFailure = deleteError
    ? deleteFailureMessage(deleteError, copy)
    : undefined;

  return (
    <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-hidden" data-app-center-panel="store-categories">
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
            <Button
              disabled={importing || scanning}
              onClick={() => importInputRef.current?.click()}
              type="button"
              variant="outline"
            >
              {copy.importAction}
            </Button>
            <Button
              aria-busy={exporting || undefined}
              disabled={exporting || scanning || loadedCategories.length === 0}
              onClick={() => {
                void exportCategories();
              }}
              type="button"
              variant="outline"
            >
              <Download className="h-4 w-4" />
              {copy.exportAction}
            </Button>
            <AppCenterRefreshButton
              busy={rootLevel.status === "loading"}
              label={messages.refresh}
              onRefresh={reload}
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
                aria-label={copy.cascade.locatePlaceholder}
                className="pl-9"
                onChange={(event) => setLocateQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    void locate();
                  }
                }}
                placeholder={copy.cascade.locatePlaceholder}
                value={locateQuery}
              />
            </div>
            <Button
              aria-busy={scanning || undefined}
              disabled={scanning}
              onClick={() => {
                void locate();
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              {copy.cascade.locateAction}
            </Button>
            {locateMiss ? (
              <span className="text-xs text-[var(--sdk-color-state-danger)]">{copy.cascade.locateEmpty}</span>
            ) : null}
          </>
        )}
      />

      <p className="text-xs text-[var(--sdk-color-text-muted)]">{copy.cascade.depthHint}</p>

      {scanning ? (
        <StatusNotice tone="default">
          <span aria-live="polite">{copy.cascade.loading}</span>
        </StatusNotice>
      ) : null}
      {notice ? <StatusNotice tone="success">{notice}</StatusNotice> : null}
      {failure ? (
        <StatusNotice tone="danger">
          <span className="flex flex-wrap items-center gap-3">
            <span>{failure}</span>
            <Button onClick={reload} size="sm" type="button" variant="outline">
              {messages.retry}
            </Button>
          </span>
        </StatusNotice>
      ) : null}
      {importError ? <StatusNotice tone="danger">{importError}</StatusNotice> : null}
      {actionFailure ? <StatusNotice tone="danger">{actionFailure}</StatusNotice> : null}
      {deleteBlocked ? <StatusNotice tone="warning">{copy.delete.blockedChildren}</StatusNotice> : null}

      {selectedPath.length > 0 ? (
        <p className="truncate text-xs text-[var(--sdk-color-text-muted)]" aria-label={copy.columns.category}>
          {selectedPath.map((node) => node.displayName).join(" → ")}
        </p>
      ) : null}

      <CascadeCategoryManager
        actions={{
          reorder: (dragged, target, position) => {
            void reorderSiblings(dragged, target, position);
          },
          create: (level, parent) => {
            if (level === 1) {
              return (
                <Button
                  disabled={formLoading}
                  onClick={() => {
                    void openForm({});
                  }}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {copy.cascade.addRoot}
                </Button>
              );
            }
            if (!parent) {
              return null;
            }
            return (
              <Button
                disabled={formLoading}
                onClick={() => {
                  void openForm({ parentId: parent.id });
                }}
                size="sm"
                type="button"
                variant="ghost"
              >
                <Plus className="h-3.5 w-3.5" />
                {copy.cascade.addChild}
              </Button>
            );
          },
          node: (node, level) => {
            const category = categoriesById.get(node.id);
            if (!category) {
              return null;
            }
            return (
              <div data-application-row-actions>
                <CategoryItemActionsMenu
                  canAddChild={level < 5}
                  disabled={busyId === category.id || formLoading}
                  inactive={category.status === "inactive"}
                  labels={{
                    more: `${copy.cascade.moreActions} ${node.displayName}`,
                    addChild: copy.cascade.addChild,
                    edit: copy.actions.edit,
                    moveUp: copy.cascade.moveUp,
                    moveDown: copy.cascade.moveDown,
                    activate: copy.actions.activate,
                    deactivate: copy.actions.deactivate,
                    delete: copy.actions.delete,
                  }}
                  onAddChild={() => {
                    void openForm({ parentId: category.id });
                  }}
                  onDelete={() => {
                    void requestDelete(category);
                  }}
                  onEdit={() => {
                    void openForm({ category });
                  }}
                  onMoveDown={() => void moveSibling(category, "down")}
                  onMoveUp={() => void moveSibling(category, "up")}
                  onToggleStatus={() => void applyLifecycle(category)}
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
            copy.cascade.level1,
            copy.cascade.level2,
            copy.cascade.level3,
            copy.cascade.level4,
            copy.cascade.level5,
          ],
          empty: copy.cascade.empty,
          emptyColumn: copy.cascade.emptyColumn,
          loading: copy.cascade.loading,
          selectHint: copy.cascade.selectHint,
          dragHint: copy.cascade.dragHint,
        }}
        // A refresh keeps the tree on screen (the cascade preserves its own
        // selection); only the first load shows the loading placeholder.
        loading={rootLevel.status === "loading" && !rootLevel.loaded}
        maxDepth={5}
        onSelect={handleSelect}
        pagination={pagination}
      />

      <AppCenterSummaryFooter
        countText={templateMessage(copy.countTemplate, { count: String(loadedCategories.length) })}
      />

      {formTarget && formCategories ? (
        <AppStoreCategoryFormDrawer
          categories={formCategories}
          {...(formTarget.category ? { category: formTarget.category } : {})}
          {...(formTarget.parentId ? { initialParentId: formTarget.parentId } : {})}
          messages={messages}
          onClose={() => setFormTarget(undefined)}
          onSaved={(updated) => {
            const editing = formTarget.category;
            setFormTarget(undefined);
            setFormCategories(undefined);
            setNotice(copy.form.saved);
            invalidateAllCategories();
            if (!updated) {
              reload();
              return;
            }
            if (editing) {
              if ((updated.parentId ?? "") === (editing.parentId ?? "")) {
                // A name/order/status edit stays in the same column; patching
                // the loaded row keeps the operator's scroll position.
                setLevels((current) => replaceCategoryInLevels(current, updated, locale));
                return;
              }
              // Re-parenting moves the row between two columns.
              reload();
              return;
            }
            // A create belongs to the parent column that is already open.
            const key = updated.parentId ?? ROOT_LEVEL_KEY;
            const level = levelsRef.current[key];
            if (level?.loaded) {
              applyLevelPage(key, [
                ...level.items.filter((item) => item.id !== updated.id),
                updated,
              ], {
                hasMore: level.hasMore,
                ...(level.nextCursor ? { nextCursor: level.nextCursor } : {}),
              });
              return;
            }
            reload();
          }}
          service={service}
        />
      ) : null}

      <ConfirmDialog
        closeOnConfirm={false}
        confirmLabel={importing ? copy.importing : copy.importConfirm}
        confirmLoading={importing}
        description={copy.importDescription.replace("{count}", String(importPlan?.items.length ?? 0))}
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
        title={copy.importTitle}
      />

      <ConfirmDialog
        closeOnConfirm={false}
        confirmLabel={deletePending ? copy.delete.deleting : copy.delete.confirm}
        confirmLoading={deletePending}
        description={(
          <span className="space-y-2">
            <span className="block">{copy.delete.description}</span>
            {deleteFailure ? (
              <span className="block font-medium text-[var(--sdk-color-state-danger)]">
                {deleteFailure}
              </span>
            ) : null}
          </span>
        )}
        onConfirm={() => {
          void confirmDelete();
        }}
        onOpenChange={(open) => {
          if (!open && !deletePending) {
            setDeletingCategory(undefined);
            setDeleteError(undefined);
          }
        }}
        open={Boolean(deletingCategory)}
        title={copy.delete.title}
        tone="danger"
      />
    </section>
  );
}

function categoryFailureMessage(
  error: unknown,
  copy: ApplicationCatalogMessages["categories"],
  messages: ApplicationCatalogMessages,
): string {
  if (isAppStoreCategoryForbidden(error)) {
    return copy.forbidden;
  }
  if (isAppStoreCategoryUnavailable(error)) {
    return copy.unavailable;
  }
  if (isAppStoreCategoryNotFound(error)) {
    return copy.notFound;
  }
  return messages.loadError;
}

/** Patch one saved row in every loaded column that holds it. */
function replaceCategoryInLevels(
  levels: Record<string, CategoryLevelState>,
  updated: AppStoreCategory,
  locale: string,
): Record<string, CategoryLevelState> {
  let changed = false;
  const next: Record<string, CategoryLevelState> = {};
  for (const [key, level] of Object.entries(levels)) {
    if (!level.items.some((item) => item.id === updated.id)) {
      next[key] = level;
      continue;
    }
    changed = true;
    next[key] = {
      ...level,
      items: sortCategories(
        level.items.map((item) => (item.id === updated.id ? updated : item)),
        locale,
      ),
    };
  }
  return changed ? next : levels;
}

/** Drop a soft-deleted row from every loaded column without a page reload. */
function withoutCategory(
  levels: Record<string, CategoryLevelState>,
  categoryId: string,
): Record<string, CategoryLevelState> {
  let changed = false;
  const next: Record<string, CategoryLevelState> = {};
  for (const [key, level] of Object.entries(levels)) {
    if (!level.items.some((item) => item.id === categoryId)) {
      next[key] = level;
      continue;
    }
    changed = true;
    next[key] = {
      ...level,
      items: level.items.filter((item) => item.id !== categoryId),
    };
  }
  return changed ? next : levels;
}

/** A failed lifecycle/move/reorder is an action failure, not a load failure. */
function actionFailureMessage(
  error: unknown,
  copy: ApplicationCatalogMessages["categories"],
): string {
  if (isAppStoreCategoryForbidden(error)) {
    return copy.forbidden;
  }
  if (isAppStoreCategoryUnavailable(error)) {
    return copy.unavailable;
  }
  if (isAppStoreCategoryNotFound(error)) {
    return copy.notFound;
  }
  return copy.actions.error;
}

/**
 * Delete failures are not load failures.
 *
 * The backend answers a delete blocked by live children with a conflict; a
 * generic "categories could not be loaded" line misleads the operator into
 * retrying the same impossible write.
 */
function deleteFailureMessage(
  error: unknown,
  copy: ApplicationCatalogMessages["categories"],
): string {
  if (isAppStoreCategoryForbidden(error)) {
    return copy.forbidden;
  }
  if (isAppStoreCategoryUnavailable(error)) {
    return copy.unavailable;
  }
  if (isAppStoreCategoryNotFound(error)) {
    return copy.notFound;
  }
  if (isAppStoreCategoryConflict(error)) {
    return copy.delete.conflict;
  }
  return copy.delete.error;
}

/** Ancestor-first ids for a deep link such as `?category=<id>`. */
function buildPathIds(
  categoryRef: string | undefined,
  categories: readonly AppStoreCategory[],
): readonly string[] {
  const reference = categoryRef?.trim();
  if (!reference) {
    return [];
  }
  const byId = new Map(categories.map((category) => [category.id, category]));
  // Deep links historically carry the public code (`?category=ai-assistants`)
  // while the cascade emits the row id; accept either instead of silently
  // rendering an unselected tree for a link that looks valid.
  const normalized = reference.toLowerCase();
  let current = byId.get(reference)
    ?? categories.find((category) => category.code.trim().toLowerCase() === normalized);
  const path: string[] = [];
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    path.unshift(current.id);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return path;
}
