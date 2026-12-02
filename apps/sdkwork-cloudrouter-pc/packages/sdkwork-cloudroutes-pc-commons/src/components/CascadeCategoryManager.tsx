import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
  type UIEvent,
} from "react";
import { ChevronRight, Loader2 } from "lucide-react";

/**
 * Generic cascading category manager.
 *
 * Renders up to `maxDepth` columns (5 by default): the first column lists root
 * categories, each subsequent column lists the children of the node selected in
 * the previous column. The component owns layout, selection, and the cascade
 * state only; copy and CRUD actions are injected through slots so any catalog
 * (App Store categories, Deploy template categories, future taxonomies) can
 * reuse it without domain coupling.
 */
export interface CascadeCategoryNode {
  id: string;
  parentId?: string;
  displayName: string;
  /** Secondary line, e.g. the stable code. */
  secondary?: string;
  status?: string;
  sortOrder?: number;
}

export interface CascadeCategoryManagerLabels {
  /** Column headings; at least `maxDepth` entries. */
  columnTitles: readonly string[];
  loading: string;
  empty: string;
  emptyColumn: string;
  selectHint: string;
  dragHint?: string;
}

/**
 * Per-column cursor pagination.
 *
 * The component only owns the viewport trigger and affordance; the host owns
 * the cursor, the page request, and the merge. `parent` is `undefined` for the
 * root column and the selected node for every deeper column.
 */
export interface CascadeCategoryPagination<T extends CascadeCategoryNode> {
  /** `level` is the zero-based cascade column; root is 0. */
  hasMore: (parent: T | undefined, level: number) => boolean;
  loading: (parent: T | undefined, level: number) => boolean;
  /** Inline failure text for the last page of that column. */
  error?: (parent: T | undefined, level: number) => string | undefined;
  loadMore: string;
  loadingLabel: string;
  retry: string;
  onLoadMore: (parent: T | undefined, level: number) => void;
  onRetry?: (parent: T | undefined, level: number) => void;
}

export interface CascadeCategoryManagerProps<T extends CascadeCategoryNode> {
  items: readonly T[];
  labels: CascadeCategoryManagerLabels;
  /** Maximum hierarchy depth; clamped to 1..5. Default 5. */
  maxDepth?: number;
  loading?: boolean;
  /** Initial selected path, used to restore selection after a reload. */
  initialPathIds?: readonly string[];
  onSelect?: (node: T, path: readonly T[]) => void;
  /** Per-column cursor paging; omit when `items` already holds the whole tree. */
  pagination?: CascadeCategoryPagination<T>;
  actions?: {
    /** Per-node actions (edit, delete, add child). */
    node?: (node: T, level: number) => ReactNode;
    /** Column-level create action, e.g. "new root" or "new child". */
    create?: (level: number, parent: T | undefined) => ReactNode;
    /** Drag-and-drop reordering among siblings (same parent only). */
    reorder?: (dragged: T, target: T, position: "before" | "after") => void;
  };
}

const DEFAULT_MAX_DEPTH = 5;

export function CascadeCategoryManager<T extends CascadeCategoryNode>({
  actions,
  initialPathIds,
  items,
  labels,
  loading = false,
  maxDepth = DEFAULT_MAX_DEPTH,
  onSelect,
  pagination,
}: CascadeCategoryManagerProps<T>) {
  const depth = Math.min(5, Math.max(1, maxDepth));
  const [selectedPath, setSelectedPath] = useState<readonly T[]>(() =>
    resolveInitialPath(items, initialPathIds));
  // The deep-link path can change after mount (URL edit, back/forward); the
  // last applied path key makes the effect idempotent while still honouring a
  // new target instead of ignoring it forever.
  const appliedInitialPath = useRef<string | undefined>(undefined);
  const selectedRowRefs = useRef(new Map<string, HTMLDivElement>());
  const [draggingId, setDraggingId] = useState<string>();
  const [dropTarget, setDropTarget] = useState<{ id: string; position: "before" | "after" }>();

  // Re-resolve the path after a reload (create/delete/rename) without losing
  // the operator's position when the nodes still exist.
  useEffect(() => {
    setSelectedPath((previous) => {
      // A transient empty list during reload must not erase the operator's
      // selection; re-resolve only when nodes are available again.
      if (items.length === 0 && previous.length > 0) {
        return previous;
      }
      const next = resolvePathByIds(items, previous.map((node) => node.id));
      // Keep the previous object array when the ids are unchanged so a page
      // append does not force a selection state update on every render.
      return samePath(previous, next) ? previous : next;
    });
  }, [items]);

  // `initialPathIds` can arrive after the async category load (deep link). Apply
  // it once the tree exists, and notify the caller so the URL/breadcrumb sync.
  useEffect(() => {
    if (items.length === 0 || !initialPathIds?.length) {
      return;
    }
    const path = resolvePathByIds(items, initialPathIds);
    if (path.length === 0) {
      return;
    }
    const pathKey = path.map((node) => node.id).join("/");
    if (appliedInitialPath.current === pathKey) {
      return;
    }
    appliedInitialPath.current = pathKey;
    // The operator already navigated to the same path (selection updated the
    // URL): record the key without pushing a second navigation.
    if (samePath(selectedPath, path)) {
      return;
    }
    setSelectedPath(path);
    onSelect?.(path[path.length - 1] as T, path);
  }, [initialPathIds, items, onSelect, selectedPath]);

  // Keep the selected row visible inside its own scroll viewport. Without this
  // a deep link or a locate jump can select a row below the fold, which looks
  // identical to "the category is missing". Key off the selected ids rather
  // than the items array: loading the next page must never yank the viewport
  // back to the selection while the operator is reading the bottom of a column.
  const selectedPathKey = selectedPath.map((node) => node.id).join("/");
  useEffect(() => {
    if (!selectedPathKey) {
      return;
    }
    for (const id of selectedPathKey.split("/")) {
      selectedRowRefs.current.get(id)?.scrollIntoView?.({ block: "nearest" });
    }
  }, [selectedPathKey]);

  const byParent = useMemo(() => groupByParent(items), [items]);
  const roots = useMemo(
    () => sortNodes(items.filter((node) => !node.parentId || !findById(items, node.parentId))),
    [items],
  );

  const select = (node: T, level: number) => {
    const next = [...selectedPath.slice(0, level), node];
    setSelectedPath(next);
    onSelect?.(node, next);
  };

  const columns = Array.from({ length: depth }, (_, level) => {
    const parent = level === 0 ? undefined : selectedPath[level - 1];
    const nodes = level === 0
      ? roots
      : parent
        ? sortNodes(byParent.get(parent.id) ?? [])
        : [];
    return { level, nodes, parent };
  });

  /**
   * Pull the next page when the operator reaches the bottom of a column.
   *
   * `loading` is the host's guard, so a scroll burst cannot enqueue the same
   * cursor twice; the button below remains the keyboard/AT path.
   */
  const handleListScroll = (
    event: UIEvent<HTMLDivElement>,
    parent: T | undefined,
    level: number,
  ) => {
    if (!pagination || !pagination.hasMore(parent, level) || pagination.loading(parent, level)) {
      return;
    }
    const element = event.currentTarget;
    if (element.scrollHeight - element.scrollTop - element.clientHeight <= 64) {
      pagination.onLoadMore(parent, level);
    }
  };

  /**
   * A page that does not fill the column would otherwise wait for a scroll
   * that can never happen. Keep requesting until the column overflows, the
   * host reports no more pages, or the column is empty (jsdom reports
   * `clientHeight = 0`, so tests never auto-drain).
   */
  const autoFillColumn = (
    element: HTMLDivElement | null,
    parent: T | undefined,
    level: number,
  ) => {
    if (!element || !pagination) {
      return;
    }
    if (!pagination.hasMore(parent, level) || pagination.loading(parent, level)) {
      return;
    }
    if (element.clientHeight <= 0 || element.scrollHeight > element.clientHeight + 8) {
      return;
    }
    const schedule = globalThis.requestAnimationFrame
      ? globalThis.requestAnimationFrame.bind(globalThis)
      : (callback: FrameRequestCallback) => { callback(0); return 0; };
    schedule(() => pagination.onLoadMore(parent, level));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 p-10 text-sm text-[var(--sdk-color-text-muted)]" role="status">
        <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
        {labels.loading}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col" data-cascade-category-manager>
      {/*
        The panel above this component is a bounded flex column (the admin
        content viewport owns the page height and clips overflow). The grid has
        to consume the remaining height instead of growing past it: with only a
        `min-h` the section height followed the rows, so the per-column
        `overflow-y-auto` never had a smaller viewport to scroll and every row
        below the fold was clipped by the shell.
      */}
      <div className="min-h-0 flex-1 overflow-x-auto overflow-y-hidden">
        <div className="grid h-full min-w-[980px] grid-cols-5 gap-3">
          {columns.map(({ level, nodes, parent }) => {
            const selected = selectedPath[level];
            return (
              <section
                aria-label={labels.columnTitles[level] ?? labels.columnTitles[0]}
                className="flex h-full min-h-0 min-w-0 flex-col rounded-[var(--sdk-radius-card)] border border-[var(--sdk-color-border-default)] bg-[var(--sdk-color-surface-panel)]"
                data-cascade-column={level}
                key={level}
              >
                <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--sdk-color-border-default)] px-3 py-2">
                  <h3 className="truncate text-xs font-semibold uppercase tracking-wide text-[var(--sdk-color-text-muted)]">
                    {labels.columnTitles[level] ?? `L${level + 1}`}
                  </h3>
                  {actions?.create && level + 1 < depth ? actions.create(level + 1, parent) : null}
                </header>

                <div
                  aria-busy={pagination?.loading(parent, level) || undefined}
                  className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5"
                  data-cascade-listbox={level}
                  onScroll={(event) => handleListScroll(event, parent, level)}
                  ref={(element) => autoFillColumn(element, parent, level)}
                  role="listbox"
                >
                  {level > 0 && !parent ? (
                    <p className="p-3 text-xs text-[var(--sdk-color-text-muted)]">{labels.selectHint}</p>
                  ) : null}

                  {parent && nodes.length === 0
                    && !pagination?.loading(parent, level)
                    && !pagination?.error?.(parent, level) ? (
                    <p className="p-3 text-xs text-[var(--sdk-color-text-muted)]">{labels.emptyColumn}</p>
                  ) : null}

                  {level === 0 && nodes.length === 0
                    && !pagination?.loading(parent, level)
                    && !pagination?.error?.(parent, level) ? (
                    <p className="p-3 text-xs text-[var(--sdk-color-text-muted)]">{labels.empty}</p>
                  ) : null}

                  {nodes.map((node) => {
                    const active = selected?.id === node.id;
                    return (
                      <div
                        className={`group flex items-stretch gap-1 rounded-[var(--sdk-radius-control)] ${
                          active ? "bg-[var(--sdk-color-brand-primary-soft)]" : "hover:bg-[var(--sdk-color-surface-panel-muted)]"
                        } ${
                          dropTarget?.id === node.id
                            ? dropTarget.position === "before"
                              ? "border-t-2 border-[var(--sdk-color-brand-primary)]"
                              : "border-b-2 border-[var(--sdk-color-brand-primary)]"
                            : ""
                        } ${draggingId === node.id ? "opacity-50" : ""} ${
                          actions?.reorder ? "cursor-grab" : ""
                        }`}
                        draggable={Boolean(actions?.reorder)}
                        key={node.id}
                        onDragEnd={() => {
                          setDraggingId(undefined);
                          setDropTarget(undefined);
                        }}
                        onDragOver={(event: DragEvent<HTMLDivElement>) => {
                          if (!actions?.reorder || !draggingId || draggingId === node.id) {
                            return;
                          }
                          const dragged = items.find((item) => item.id === draggingId);
                          if (!dragged || (dragged.parentId ?? "") !== (node.parentId ?? "")) {
                            return;
                          }
                          event.preventDefault();
                          if (event.dataTransfer) {
                            event.dataTransfer.dropEffect = "move";
                          }
                          const rect = event.currentTarget.getBoundingClientRect();
                          setDropTarget({
                            id: node.id,
                            position: event.clientY < rect.top + rect.height / 2 ? "before" : "after",
                          });
                        }}
                        onDragStart={(event: DragEvent<HTMLDivElement>) => {
                          if (!actions?.reorder) {
                            return;
                          }
                          setDraggingId(node.id);
                          if (event.dataTransfer) {
                            event.dataTransfer.effectAllowed = "move";
                            event.dataTransfer.setData("text/plain", node.id);
                          }
                        }}
                        onDrop={(event: DragEvent<HTMLDivElement>) => {
                          if (!actions?.reorder || !draggingId) {
                            return;
                          }
                          event.preventDefault();
                          const dragged = items.find((item) => item.id === draggingId);
                          if (
                            dragged
                            && dragged.id !== node.id
                            && (dragged.parentId ?? "") === (node.parentId ?? "")
                          ) {
                            actions.reorder(
                              dragged,
                              node,
                              dropTarget?.id === node.id ? dropTarget.position : "before",
                            );
                          }
                          setDraggingId(undefined);
                          setDropTarget(undefined);
                        }}
                        ref={(element) => {
                          if (active && element) {
                            selectedRowRefs.current.set(node.id, element);
                          } else {
                            selectedRowRefs.current.delete(node.id);
                          }
                        }}
                        title={actions?.reorder ? labels.dragHint : undefined}
                      >
                        <button
                          aria-selected={active}
                          className="flex min-w-0 flex-1 items-center gap-2 rounded-[var(--sdk-radius-control)] px-2 py-2 text-left"
                          onClick={() => select(node, level)}
                          role="option"
                          type="button"
                        >
                          <span className="min-w-0 flex-1">
                            <span className={`block truncate text-sm ${active ? "font-semibold text-[var(--sdk-color-brand-primary)]" : "text-[var(--sdk-color-text-primary)]"}`}>
                              {node.displayName}
                            </span>
                            {node.secondary ? (
                              <span className="mt-0.5 block truncate font-mono text-[11px] text-[var(--sdk-color-text-muted)]">
                                {node.secondary}
                              </span>
                            ) : null}
                          </span>
                          {level < depth - 1 ? (
                            <ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[var(--sdk-color-text-muted)]" />
                          ) : null}
                        </button>
                        {actions?.node ? (
                          <div className="flex shrink-0 items-center pr-1">
                            {actions.node(node, level + 1)}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}

                  {pagination && (pagination.hasMore(parent, level)
                    || pagination.loading(parent, level)
                    || pagination.error?.(parent, level)) ? (
                    <div
                      className="mt-1 flex flex-col items-center gap-1 border-t border-[var(--sdk-color-border-default)] px-1 py-2"
                      data-cascade-load-more={level}
                    >
                      {pagination.error?.(parent, level) ? (
                        <p className="w-full text-center text-[11px] text-[var(--sdk-color-state-danger)]" role="alert">
                          {pagination.error(parent, level)}
                        </p>
                      ) : null}
                      {pagination.loading(parent, level)
                        || (!pagination.error?.(parent, level) && pagination.hasMore(parent, level)) ? (
                        <button
                          aria-busy={pagination.loading(parent, level) || undefined}
                          className="inline-flex items-center gap-1.5 rounded-[var(--sdk-radius-control)] px-2 py-1 text-xs font-medium text-[var(--sdk-color-brand-primary)] transition-colors hover:bg-[var(--sdk-color-surface-panel-muted)] disabled:cursor-wait disabled:opacity-70"
                          disabled={pagination.loading(parent, level)}
                          onClick={() => pagination.onLoadMore(parent, level)}
                          type="button"
                        >
                          {pagination.loading(parent, level) ? (
                            <>
                              <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                              <span aria-live="polite">{pagination.loadingLabel}</span>
                            </>
                          ) : (
                            pagination.loadMore
                          )}
                        </button>
                      ) : null}
                      {pagination.error?.(parent, level) && pagination.onRetry ? (
                        <button
                          className="rounded-[var(--sdk-radius-control)] px-2 py-1 text-xs font-medium text-[var(--sdk-color-brand-primary)] underline-offset-2 hover:underline"
                          onClick={() => pagination.onRetry?.(parent, level)}
                          type="button"
                        >
                          {pagination.retry}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function groupByParent<T extends CascadeCategoryNode>(items: readonly T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    if (!item.parentId) {
      continue;
    }
    const list = map.get(item.parentId) ?? [];
    list.push(item);
    map.set(item.parentId, list);
  }
  return map;
}

function sortNodes<T extends CascadeCategoryNode>(nodes: readonly T[]): T[] {
  return [...nodes].sort((left, right) =>
    (left.sortOrder ?? 0) - (right.sortOrder ?? 0)
    || left.displayName.localeCompare(right.displayName)
    || left.id.localeCompare(right.id));
}

function findById<T extends CascadeCategoryNode>(items: readonly T[], id: string): T | undefined {
  return items.find((item) => item.id === id);
}

function samePath<T extends CascadeCategoryNode>(
  left: readonly T[],
  right: readonly T[],
): boolean {
  return left.length === right.length
    && left.every((node, index) => node.id === right[index]?.id);
}

function resolvePathByIds<T extends CascadeCategoryNode>(
  items: readonly T[],
  ids: readonly string[] | undefined,
): readonly T[] {
  if (!ids?.length) {
    return [];
  }
  // Only the last id is the selected node; the preceding entries are an
  // ancestor hint from an older URL. Walking the node's current parent chain
  // keeps the selection attached after a re-parent, instead of dropping it
  // because the cached intermediate ids no longer line up.
  let current = findById(items, ids[ids.length - 1] as string);
  const path: T[] = [];
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    path.unshift(current);
    current = current.parentId ? findById(items, current.parentId) : undefined;
  }
  return path;
}

function resolveInitialPath<T extends CascadeCategoryNode>(
  items: readonly T[],
  ids: readonly string[] | undefined,
): readonly T[] {
  return resolvePathByIds(items, ids);
}
