import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MoreHorizontal, RefreshCw, Search, X } from 'lucide-react';
import { AdminTableShell } from './AdminTableShell';
import { BottomPagination } from './BottomPagination';
import { BusinessStatePanel, BusinessStateTableRow } from './BusinessState';
import { AdminResourceHelpButton, type AdminResourceHelpContent } from './AdminResourceHelp';

export type AdminResourceRecord = Record<string, unknown>;
export type AdminResourceLoadParams = {
  page: number;
  pageSize: number;
  /** Active select/text-filter values keyed by filter key. */
  filters?: Record<string, string>;
  /**
   * Committed free-text search term when the section runs server-side search
   * (`AdminResourceSection.searchMode: 'server'`). Never sent for client
   * sections, which keep filtering the loaded page in the browser.
   */
  search?: string;
};

export type AdminResourceSelectFilter = {
  key: string;
  label: string;
  /** Default filter control. `'select'` is accepted explicitly for readability. */
  kind?: 'select';
  /** 静态选项，或按当前 filter 值动态求值的级联选项
   *  （如 region 选项随选中的 provider 变化）。 */
  options:
    | readonly { value: string; label: string }[]
    | ((filters: Record<string, string>) => readonly { value: string; label: string }[]);
  placeholder?: string;
};

/** Free-text filter control kind; `date`/`datetime-local` cover time windows. */
export type AdminResourceInputFilterKind = 'text' | 'date' | 'datetime-local' | 'number' | 'search';

/**
 * Text-like filter (identifiers, currency codes, creation-time bounds).
 *
 * Values are committed with a short debounce so typing does not fire one list
 * request per keystroke, while the committed value still resets pagination.
 */
export type AdminResourceInputFilter = {
  key: string;
  label: string;
  kind: AdminResourceInputFilterKind;
  placeholder?: string;
  maxLength?: number;
};

export type AdminResourceFilter = AdminResourceSelectFilter | AdminResourceInputFilter;

/** Snapshot of the list query currently applied by the toolbar controls. */
export type AdminResourceListQuery = {
  filters: Record<string, string>;
  search?: string;
  page: number;
  pageSize: number;
};

export type AdminResourceCollectionMeta = {
  page: number;
  pageSize: number;
  total?: number;
  totalPages?: number;
  hasMore?: boolean;
};

export type AdminResourceColumn = {
  key: string;
  label: string;
  align?: 'right';
  format?: (value: unknown, record: AdminResourceRecord) => string;
  /**
   * 富单元格内容（品牌标记、状态药丸、代码标签等）。设置后单元格渲染该节点而不是
   * `format` 的纯文本；此时单元格不再截断文本、也不写 `title`，由渲染内容自行提供
   * 完整信息与无障碍标签。纯文本列仍走 `format`。
   */
  render?: (value: unknown, record: AdminResourceRecord) => React.ReactNode;
};

export type AdminResourceSection<TSectionId extends string = string, TGroup extends string = string> = {
  id: TSectionId;
  title: string;
  description: string;
  icon: React.ReactNode;
  load: (params?: AdminResourceLoadParams) => Promise<unknown>;
  columns: AdminResourceColumn[];
  searchFields: string[];
  /**
   * Optional filter controls rendered above the list; values are forwarded to
   * `load` through `AdminResourceLoadParams.filters`.
   */
  filters?: AdminResourceFilter[];
  /**
   * Search behavior. `'client'` (default) filters the loaded page in the
   * browser; `'server'` forwards the committed search term as
   * `AdminResourceLoadParams.search` and renders exactly what the server
   * returned, which is what record consoles with paged data need.
   */
  searchMode?: 'client' | 'server';
  /**
   * Per-section search placeholder. Record consoles search different fields
   * (intent no vs refund no), so the shared placeholder would be misleading.
   */
  searchPlaceholder?: string;
  /**
   * Section-owned toolbar buttons that need the current query (CSV export,
   * statement download). Resolved on render so the handler always sees the
   * filters and search term the operator is looking at.
   */
  resolveToolbarActions?: (query: AdminResourceListQuery) => AdminResourceAction[];
  /**
   * Aggregate strip rendered above the table (record totals, amount sums for
   * the active filters). Server-side sections use this instead of summing the
   * visible page, which would understate every figure.
   */
  renderSummary?: (query: AdminResourceListQuery) => React.ReactNode;
  group: TGroup;
  action?: AdminResourceAction;
  actions?: AdminResourceAction[];
  pagination?: AdminResourcePagination;
  rowActions?: AdminResourceRowAction<TSectionId, TGroup>[];
  help?: AdminResourceHelpContent;
};

export type AdminResourceAction = {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
};

export type AdminResourcePagination = {
  initialPageSize?: number;
  pageSizeOptions?: number[];
};

export type AdminResourceRowAction<TSectionId extends string = string, TGroup extends string = string> = {
  label: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'danger';
  title?: string | ((record: AdminResourceRecord) => string);
  isDisabled?: (record: AdminResourceRecord) => boolean;
  isVisible?: (record: AdminResourceRecord) => boolean;
  onClick: (record: AdminResourceRecord, section: AdminResourceSection<TSectionId, TGroup>) => void;
};

/** 行操作平铺上限：超出部分收进「更多」溢出菜单，避免窄屏溢出。 */
const ROW_ACTIONS_PINNED_LIMIT = 3;

type AdminResourceState = {
  loading: boolean;
  error: string | null;
  records: AdminResourceRecord[];
  collectionMeta: AdminResourceCollectionMeta | null;
};

export interface AdminResourceCenterProps<TSectionId extends string = string, TGroup extends string = string> {
  sections: AdminResourceSection<TSectionId, TGroup>[];
  activeSectionId?: TSectionId;
  initialSectionId?: TSectionId;
  showSectionNavigation?: boolean;
  errorTitle?: string;
  loadingTitle?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  searchPlaceholder?: string;
  reloadLabel?: string;
  tableViewportDataAttribute?: string;
  refreshKey?: unknown;
  paginationNextLabel?: string;
  paginationPageLabel?: string;
  paginationPageSizeLabel?: string;
  paginationPreviousLabel?: string;
  paginationShowingLabel?: string;
  /** Label before the total matching record count (e.g. "Total"). */
  paginationTotalLabel?: string;
  onRecordOpen?: (record: AdminResourceRecord, section: AdminResourceSection<TSectionId, TGroup>) => void;
  recordActionColumnLabel?: string;
  recordOpenLabel?: string;
  retryLabel?: string;
  helpLabel?: string;
  helpCloseLabel?: string;
  helpNotesLabel?: string;
  /** 「更多」溢出菜单按钮的无障碍标签。 */
  rowActionsMoreLabel?: string;
  /** Shown on the button that resets every active filter and the search box. */
  clearFiltersLabel?: string;
}

const INITIAL_STATE: AdminResourceState = {
  loading: true,
  error: null,
  records: [],
  collectionMeta: null,
};

/** Text/date filters commit after this idle window so typing stays one request. */
const FILTER_INPUT_DEBOUNCE_MS = 350;
/** Server-side search commits after this idle window (same rationale). */
const SERVER_SEARCH_DEBOUNCE_MS = 300;

function filtersEqual(left: Record<string, string>, right: Record<string, string>): boolean {
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  for (const key of keys) {
    if ((left[key] ?? '') !== (right[key] ?? '')) {
      return false;
    }
  }
  return true;
}

/** Narrows a filter to its dropdown variant (the default control kind). */
function isAdminResourceSelectFilter(
  filter: AdminResourceFilter,
): filter is AdminResourceSelectFilter {
  return filter.kind === undefined || filter.kind === 'select';
}

export function AdminResourceCenter<TSectionId extends string = string, TGroup extends string = string>({
  activeSectionId,
  emptyDescription = 'Adjust the search query or reload the current section.',
  emptyTitle = 'No records',
  errorTitle = 'Data could not be loaded',
  initialSectionId,
  loadingTitle = 'Loading records...',
  onRecordOpen,
  paginationNextLabel = 'Next page',
  paginationPageLabel = 'Page',
  paginationPageSizeLabel = 'Rows',
  paginationPreviousLabel = 'Previous page',
  paginationShowingLabel = 'Showing',
  paginationTotalLabel,
  recordActionColumnLabel = 'Action',
  recordOpenLabel = 'Details',
  reloadLabel = 'Reload',
  refreshKey,
  retryLabel,
  searchPlaceholder = 'Search records',
  sections,
  showSectionNavigation = true,
  tableViewportDataAttribute,
  helpLabel,
  helpCloseLabel,
  helpNotesLabel,
  rowActionsMoreLabel = 'More',
  clearFiltersLabel = 'Clear filters',
}: AdminResourceCenterProps<TSectionId, TGroup>) {
  const firstSection = sections[0];
  if (!firstSection) {
    throw new Error('AdminResourceCenter requires at least one section.');
  }

  const [uncontrolledActiveTab, setUncontrolledActiveTab] = useState<TSectionId>(
    activeSectionId ?? initialSectionId ?? firstSection.id,
  );
  const [search, setSearch] = useState('');
  /** Immediate filter-control values; text inputs commit on a short debounce. */
  const [filterDrafts, setFilterDrafts] = useState<Record<string, string>>({});
  /** Committed filter values — the ones a list request is built from. */
  const [filterState, setFilterState] = useState<Record<string, string>>({});
  /** Committed server-side search term (only used by `searchMode: 'server'`). */
  const [serverSearch, setServerSearch] = useState('');
  const [stateByTab, setStateByTab] = useState<Record<TSectionId, AdminResourceState>>(
    () => Object.fromEntries(sections.map((section) => [section.id, INITIAL_STATE])) as Record<TSectionId, AdminResourceState>,
  );
  const [paginationByTab, setPaginationByTab] = useState<Record<string, AdminResourceLoadParams>>(() =>
    Object.fromEntries(
      sections
        .filter((section) => section.pagination)
        .map((section) => [
          section.id,
          {
            page: 1,
            pageSize: normalizePageSize(section.pagination?.initialPageSize),
          },
        ]),
    ),
  );
  const requestedActiveTab = activeSectionId ?? uncontrolledActiveTab;
  const activeSection = sections.find((section) => section.id === requestedActiveTab) ?? firstSection;
  const activeTab = activeSection.id;
  const activeState = stateByTab[activeTab] ?? INITIAL_STATE;
  const activeActions = activeSection.actions ?? (activeSection.action ? [activeSection.action] : []);
  const activePagination = activeSection.pagination;
  const activePageState = paginationByTab[activeTab] ?? {
    page: 1,
    pageSize: normalizePageSize(activePagination?.initialPageSize),
  };
  const recordRowActions = activeSection.rowActions ?? [];
  // 工具栏动作与汇总条必须与列表本身使用同一份「已提交」条件：草稿态筛选会
  // 让汇总/导出在防抖窗口内按列表尚未应用的条件计算，出现与列表不一致。
  const activeQuery: AdminResourceListQuery = {
    filters: filterState,
    ...(activeSection.searchMode === 'server' && serverSearch ? { search: serverSearch } : {}),
    page: activePageState.page,
    pageSize: activePageState.pageSize,
  };
  const activeToolbarActions = activeSection.resolveToolbarActions?.(activeQuery) ?? [];
  const activeSummary = activeSection.renderSummary?.(activeQuery) ?? null;
  const hasRecordActions = Boolean(onRecordOpen) || recordRowActions.length > 0;
  const tableColumnCount = activeSection.columns.length + (hasRecordActions ? 1 : 0);
  const declaredTotalPages = activeState.collectionMeta?.totalPages
    ?? (activeState.collectionMeta?.total !== undefined
      ? Math.max(1, Math.ceil(activeState.collectionMeta.total / activePageState.pageSize))
      : undefined);
  const hasNextPage = activeState.collectionMeta?.hasMore
    ?? (declaredTotalPages !== undefined
      ? activePageState.page < declaredTotalPages
      : activeState.records.length >= activePageState.pageSize);
  const totalPages = declaredTotalPages
    ?? Math.max(1, activePageState.page + (hasNextPage ? 1 : 0));

  const loadSection = useCallback(async (
    section: AdminResourceSection<TSectionId, TGroup>,
    pageState?: AdminResourceLoadParams,
    isActive: () => boolean = () => true,
  ) => {
    setStateByTab((current) => ({
      ...current,
      [section.id]: { ...(current[section.id] ?? INITIAL_STATE), loading: true, error: null },
    }));
    try {
      const activeFilters = Object.fromEntries(
        (section.filters ?? []).map((filter) => [filter.key, filterState[filter.key] ?? '']),
      );
      const committedSearch = section.searchMode === 'server' && serverSearch ? { search: serverSearch } : {};
      const hasFilterInputs = Boolean(section.filters?.length) || section.searchMode === 'server';
      const result = await section.load(
        pageState
          ? { ...pageState, filters: activeFilters, ...committedSearch }
          : hasFilterInputs
            ? { page: 1, pageSize: 20, filters: activeFilters, ...committedSearch }
            : undefined,
      );
      const records = readAdminResourceRecordList(result);
      const collectionMeta = readAdminResourceCollectionMeta(result);
      if (isActive()) {
        setStateByTab((current) => ({
          ...current,
          [section.id]: { loading: false, error: null, records, collectionMeta },
        }));
      }
    } catch (error) {
      if (isActive()) {
        setStateByTab((current) => ({
          ...current,
          [section.id]: {
            loading: false,
            error: error instanceof Error && error.message ? error.message : errorTitle,
            records: [],
            collectionMeta: null,
          },
        }));
      }
    }
    // filterState / serverSearch 参与依赖：筛选或服务端搜索提交后重建闭包，
    // 由 useEffect 驱动重新加载，保证传入 section.load 的筛选值始终是最新值。
  }, [errorTitle, filterState, serverSearch]);

  useEffect(() => {
    let active = true;
    void loadSection(activeSection, activePagination ? activePageState : undefined, () => active);
    return () => {
      active = false;
    };
  }, [activePageState.page, activePageState.pageSize, activePagination, activeSection, loadSection, refreshKey]);

  useEffect(() => {
    // 切换资源分节时丢弃上一节的搜索词与筛选，避免请求带着看不见的条件。
    setSearch('');
    setFilterDrafts({});
    setFilterState({});
    setServerSearch('');
  }, [activeTab]);

  // 文本/日期筛选按输入防抖提交：连续键入不触发逐字请求，但提交后仍会回到第一页。
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilterState((current) => (
        filtersEqual(current, filterDrafts) ? current : { ...filterDrafts }
      ));
    }, FILTER_INPUT_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [filterDrafts]);

  // 服务端搜索同样防抖提交，并且在分节关闭服务端搜索时清空残留条件。
  useEffect(() => {
    if (activeSection.searchMode !== 'server') {
      setServerSearch('');
      return undefined;
    }
    const timer = setTimeout(() => {
      setServerSearch(search.trim());
    }, SERVER_SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [activeSection.searchMode, search]);

  // 条件变化必须回到第一页：停留在旧条件算出的深页会显示「无记录」而误导操作员。
  useEffect(() => {
    if (!activePagination) return;
    setPaginationByTab((current) => {
      const currentPageState = current[activeTab];
      if (!currentPageState || currentPageState.page === 1) return current;
      return { ...current, [activeTab]: { ...currentPageState, page: 1 } };
    });
  }, [activePagination, activeTab, filterState, serverSearch]);

  useEffect(() => {
    setPaginationByTab((current) => {
      let changed = false;
      const next = { ...current };
      for (const section of sections) {
        if (!section.pagination || next[section.id]) {
          continue;
        }
        next[section.id] = {
          page: 1,
          pageSize: normalizePageSize(section.pagination.initialPageSize),
        };
        changed = true;
      }
      return changed ? next : current;
    });
  }, [sections]);

  const visibleRecords = useMemo(() => {
    // 服务端搜索模式下结果集已由后端收窄，客户端再过滤会隐藏后端命中的记录。
    if (activeSection.searchMode === 'server') {
      return activeState.records;
    }
    const query = search.trim().toLowerCase();
    if (!query) {
      return activeState.records;
    }
    return activeState.records.filter((record) =>
      activeSection.searchFields.some((field) =>
        String(record[field] ?? '').toLowerCase().includes(query),
      ),
    );
  }, [activeSection.searchFields, activeSection.searchMode, activeState.records, search]);

  // 任一筛选或搜索词非空即视为「有条件」：清空按钮按此出现，清空后回到无条件的首页。
  const hasActiveFilters = search.trim() !== ''
    || Object.values(filterDrafts).some((value) => value.trim() !== '');

  function clearAllFilters() {
    setSearch('');
    setFilterDrafts({});
    setFilterState({});
    setServerSearch('');
  }

  const groupedSections = useMemo(() => groupAdminResourceSections(sections), [sections]);
  const viewportProps = tableViewportDataAttribute
    ? { [`data-${tableViewportDataAttribute}`]: true }
    : undefined;
  const paginationFooter = activePagination ? (
    <BottomPagination
      disabled={activeState.loading}
      hasNextPage={hasNextPage}
      itemCount={visibleRecords.length}
      nextLabel={paginationNextLabel}
      onNextPage={() => updateSectionPagination(activeTab, { page: activePageState.page + 1 })}
      onPageSizeChange={(pageSize) => updateSectionPagination(activeTab, { page: 1, pageSize })}
      onPreviousPage={() => updateSectionPagination(activeTab, { page: Math.max(1, activePageState.page - 1) })}
      page={activePageState.page}
      pageLabel={`${paginationPageLabel} ${activePageState.page}${activeState.collectionMeta ? ` / ${totalPages}` : ''}`}
      pageSize={activePageState.pageSize}
      pageSizeLabel={paginationPageSizeLabel}
      pageSizeOptions={activePagination.pageSizeOptions}
      previousLabel={paginationPreviousLabel}
      showingLabel={paginationShowingLabel}
      totalItems={activeState.collectionMeta?.total}
      totalLabel={paginationTotalLabel}
    />
  ) : undefined;

  function updateSectionPagination(sectionId: TSectionId, patch: Partial<AdminResourceLoadParams>) {
    setPaginationByTab((current) => {
      const currentPageState = current[sectionId] ?? {
        page: 1,
        pageSize: normalizePageSize(sections.find((section) => section.id === sectionId)?.pagination?.initialPageSize),
      };
      return {
        ...current,
        [sectionId]: {
          ...currentPageState,
          ...patch,
        },
      };
    });
  }

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-[#1a1a1a]">
      {showSectionNavigation && (
        <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-[#121212]">
          <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-3 py-4 custom-scrollbar">
            {groupedSections.map((group) => (
              <div className="space-y-1" key={group.name}>
                <div className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase text-slate-400 dark:text-slate-500">
                  {group.name}
                </div>
                {group.sections.map((section) => (
                  <button
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                      activeTab === section.id
                        ? 'bg-lobster-50 text-lobster-600 dark:bg-lobster-500/10 dark:text-lobster-400'
                        : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white'
                    }`}
                    key={section.id}
                    onClick={() => {
                      setUncontrolledActiveTab(section.id);
                      setSearch('');
                    }}
                    type="button"
                  >
                    {section.icon}
                    <span className="truncate">{section.title}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </aside>
      )}

      <main className="flex min-w-0 flex-1 flex-col bg-white dark:bg-[#1a1a1a]">
        <div className="flex shrink-0 flex-col gap-3 border-b border-slate-200 p-3 dark:border-white/10 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
            {activeSection.filters?.map((filter) => {
              if (isAdminResourceSelectFilter(filter)) {
                return (
                  <select
                    aria-label={filter.label}
                    className="h-9 shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-700 shadow-sm outline-none transition-colors focus:border-lobster-500 dark:border-white/10 dark:bg-[#1e1e1e] dark:text-slate-200"
                    key={filter.key}
                    onChange={(event) => {
                      // 下拉筛选立即提交；loadSection 随 filterState 重建，
                      // 由 useEffect 依赖驱动重新加载（filters 始终为最新值）。
                      const value = event.target.value;
                      setFilterDrafts((current) => ({ ...current, [filter.key]: value }));
                      setFilterState((current) => ({ ...current, [filter.key]: value }));
                      // 过滤条件变化时回到第一页，避免停留在旧过滤下的深页。
                      if (activePagination) {
                        setPaginationByTab((current) => ({
                          ...current,
                          [activeTab]: { ...(current[activeTab] ?? activePageState), page: 1 },
                        }));
                      }
                    }}
                    title={filter.label}
                    value={filterDrafts[filter.key] ?? ''}
                  >
                    <option value="">{filter.placeholder ?? filter.label}</option>
                    {(typeof filter.options === 'function' ? filter.options(filterDrafts) : filter.options).map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                );
              }
              return (
                <input
                  aria-label={filter.label}
                  className="h-9 shrink-0 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 shadow-sm outline-none transition-colors placeholder:text-slate-400 focus:border-lobster-500 dark:border-white/10 dark:bg-[#1e1e1e] dark:text-slate-200"
                  inputMode={filter.kind === 'number' ? 'numeric' : undefined}
                  key={filter.key}
                  maxLength={filter.maxLength}
                  onChange={(event) => {
                    // 立即回显，但由 filterState 的防抖提交驱动请求，避免逐字请求。
                    const value = event.target.value;
                    setFilterDrafts((current) => ({ ...current, [filter.key]: value }));
                  }}
                  placeholder={filter.placeholder ?? filter.label}
                  title={filter.label}
                  type={filter.kind}
                  value={filterDrafts[filter.key] ?? ''}
                />
              );
            })}
            <div className="relative min-w-0 flex-1 md:max-w-72">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-4 text-sm text-slate-900 shadow-sm outline-none transition-colors placeholder:text-slate-400 focus:border-lobster-500 dark:border-white/10 dark:bg-[#1e1e1e] dark:text-white"
                onChange={(event) => setSearch(event.target.value)}
                placeholder={activeSection.searchPlaceholder ?? searchPlaceholder}
                type="text"
                value={search}
              />
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            {activeActions.map((action, index) => (
              <button
                className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-lobster-500 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-lobster-600 disabled:opacity-60"
                key={`${action.label}-${index}`}
                onClick={action.onClick}
                type="button"
              >
                {action.icon}
                {action.label}
              </button>
            ))}
            {helpLabel && activeSection.help ? (
              <AdminResourceHelpButton
                closeLabel={helpCloseLabel}
                content={activeSection.help}
                label={helpLabel}
                notesLabel={helpNotesLabel}
              />
            ) : null}
            {activeToolbarActions.map((action, index) => (
              <button
                className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                key={`toolbar-${action.label}-${index}`}
                onClick={action.onClick}
                type="button"
              >
                {action.icon}
                {action.label}
              </button>
            ))}
            {hasActiveFilters ? (
              <button
                className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                onClick={clearAllFilters}
                type="button"
              >
                <X className="h-4 w-4" />
                {clearFiltersLabel}
              </button>
            ) : null}
            <button
              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
              onClick={() => void loadSection(activeSection, activePagination ? activePageState : undefined)}
              type="button"
            >
              <RefreshCw className="h-4 w-4" />
              {reloadLabel}
            </button>
          </div>
        </div>

        {activeSummary ? (
          <div className="shrink-0 border-b border-slate-200 px-5 py-3 dark:border-white/10">
            {activeSummary}
          </div>
        ) : null}

        {activeState.error ? (
          <BusinessStatePanel
            className="min-h-[360px]"
            description={activeState.error}
            kind="error"
            onRetry={() => void loadSection(activeSection, activePagination ? activePageState : undefined)}
            retryLabel={retryLabel}
            title={errorTitle}
          />
        ) : (
          <AdminTableShell
            className="m-5 mt-4 min-h-0 flex-1 rounded-xl"
            footer={paginationFooter}
            viewportClassName="min-h-0 flex-1 custom-scrollbar"
            viewportProps={viewportProps}
          >
            <table className="w-full min-w-[760px] text-left text-sm text-slate-600 dark:text-slate-400">
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-white/10 dark:bg-[#121212] dark:text-slate-400">
                <tr>
                  {activeSection.columns.map((column) => (
                    <th
                      className={`px-6 py-4 font-semibold ${column.align === 'right' ? 'text-right' : ''}`}
                      key={column.key}
                    >
                      {column.label}
                    </th>
                  ))}
                  {hasRecordActions ? (
                    <th className="px-6 py-4 text-right font-semibold">
                      {recordActionColumnLabel}
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-white/5">
                {activeState.loading ? (
                  <BusinessStateTableRow colSpan={tableColumnCount} kind="loading" title={loadingTitle} />
                ) : visibleRecords.length === 0 ? (
                  <BusinessStateTableRow
                    colSpan={tableColumnCount}
                    description={emptyDescription}
                    kind="empty"
                    title={emptyTitle}
                  />
                ) : visibleRecords.map((record, index) => (
                  <tr className="transition-colors hover:bg-slate-50 dark:hover:bg-white/5" key={adminResourceRecordKey(record, index)}>
                    {activeSection.columns.map((column) => {
                      const hasRenderer = typeof column.render === 'function';
                      const cellValue = hasRenderer ? null : formatAdminResourceColumnCell(column, record);
                      return (
                        <td
                          className={`px-6 py-4 ${
                            hasRenderer ? 'align-middle' : 'max-w-[280px] truncate'
                          } ${column.align === 'right' ? 'text-right tabular-nums' : ''}`}
                          key={column.key}
                          title={hasRenderer ? undefined : (cellValue ?? undefined)}
                        >
                          {hasRenderer && column.render ? column.render(record[column.key], record) : cellValue}
                        </td>
                      );
                    })}
                        {hasRecordActions ? (
                          <td className="px-6 py-4 text-right">
                            <div className="flex justify-end gap-2">
                              {onRecordOpen ? (
                                <button
                                  className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                                  onClick={() => onRecordOpen(record, activeSection)}
                                  type="button"
                                >
                                  {recordOpenLabel}
                                </button>
                              ) : null}
                              {(() => {
                                const visibleActions = recordRowActions.filter((action) => action.isVisible?.(record) ?? true);
                                const pinnedActions = visibleActions.slice(0, ROW_ACTIONS_PINNED_LIMIT);
                                const overflowActions = visibleActions.slice(ROW_ACTIONS_PINNED_LIMIT);
                                return (
                                  <>
                                    {pinnedActions.map((action, actionIndex) => {
                                      const actionDisabled = action.isDisabled?.(record) ?? false;
                                      const actionTitle = typeof action.title === 'function' ? action.title(record) : action.title;
                                      return (
                                        <button
                                          className={adminResourceRowActionClassName(action.tone)}
                                          disabled={actionDisabled}
                                          key={`${action.label}-${actionIndex}`}
                                          onClick={() => action.onClick(record, activeSection)}
                                          title={actionTitle}
                                          type="button"
                                        >
                                          {action.icon}
                                          {action.label}
                                        </button>
                                      );
                                    })}
                                    {overflowActions.length > 0 ? (
                                      <RowActionsMenu
                                        actions={overflowActions}
                                        moreLabel={rowActionsMoreLabel}
                                        record={record}
                                        section={activeSection}
                                      />
                                    ) : null}
                                  </>
                                );
                              })()}
                            </div>
                          </td>
                        ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </AdminTableShell>
        )}
      </main>
    </div>
  );
}

function normalizePageSize(pageSize: number | undefined): number {
  return Number.isFinite(pageSize) && pageSize && pageSize > 0 ? Math.trunc(pageSize) : 50;
}

function adminResourceRowActionClassName(tone: 'default' | 'danger' | undefined): string {
  // `shrink-0 whitespace-nowrap`：表格列被挤压时行操作按钮必须整词不换行，
  // 否则「编辑 / 删除」会被拆成竖排两行（窄屏 + 多列时高发）。
  if (tone === 'danger') {
    return 'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-red-500/30 dark:bg-white/5 dark:text-red-300 dark:hover:bg-red-500/10';
  }
  return 'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10';
}

function groupAdminResourceSections<TSectionId extends string, TGroup extends string>(
  sections: AdminResourceSection<TSectionId, TGroup>[],
): Array<{ name: TGroup; sections: AdminResourceSection<TSectionId, TGroup>[] }> {
  const groups: Array<{ name: TGroup; sections: AdminResourceSection<TSectionId, TGroup>[] }> = [];
  for (const section of sections) {
    let group = groups.find((item) => item.name === section.group);
    if (!group) {
      group = { name: section.group, sections: [] };
      groups.push(group);
    }
    group.sections.push(section);
  }
  return groups;
}

export function readAdminResourceRecordList(value: unknown): AdminResourceRecord[] {
  const data = readAdminResourcePayload(value);
  if (Array.isArray(data)) {
    return data.filter(isAdminResourceRecord);
  }
  if (!isAdminResourceRecord(data)) {
    return [];
  }
  for (const key of ['items', 'records', 'list', 'data']) {
    const items = data[key];
    if (Array.isArray(items)) {
      return items.filter(isAdminResourceRecord);
    }
  }
  const item = data.item;
  if (isAdminResourceRecord(item)) {
    return [item];
  }
  return Object.entries(data)
    .filter(([, itemValue]) => typeof itemValue !== 'object' || itemValue === null)
    .map(([key, itemValue]) => ({ metric: key, value: itemValue }));
}

export function readAdminResourceCollectionMeta(value: unknown): AdminResourceCollectionMeta | null {
  const data = readAdminResourcePayload(value);
  if (!isAdminResourceRecord(data)) {
    return null;
  }
  const pageInfo = isAdminResourceRecord(data.pageInfo) ? data.pageInfo : data;
  const page = readPositiveSafeInteger(pageInfo.page);
  const pageSize = readPositiveSafeInteger(pageInfo.pageSize);
  if (page === null || pageSize === null) {
    return null;
  }
  const result: AdminResourceCollectionMeta = { page, pageSize };
  const total = readSafeCount(pageInfo.totalItems ?? pageInfo.total);
  const totalPages = readSafeCount(pageInfo.totalPages);
  if (total !== null) {
    result.total = total;
  }
  if (totalPages !== null) {
    result.totalPages = totalPages;
  }
  if (typeof pageInfo.hasMore === 'boolean') {
    result.hasMore = pageInfo.hasMore;
  }
  return result;
}

export function readAdminResourcePayload(value: unknown): unknown {
  if (!isAdminResourceRecord(value)) {
    return value;
  }
  if ('data' in value) {
    return value.data;
  }
  return value;
}

function readFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function readSafeCount(value: unknown): number | null {
  const parsed = readFiniteNumber(value);
  return parsed !== null && Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
}

function readPositiveSafeInteger(value: unknown): number | null {
  const parsed = readSafeCount(value);
  return parsed !== null && parsed > 0 ? parsed : null;
}

export function isAdminResourceRecord(value: unknown): value is AdminResourceRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function adminResourceRecordKey(record: AdminResourceRecord, index: number): string {
  const id = record.id ?? record.uuid ?? record.skuId ?? record.orderId;
  return typeof id === 'string' && id ? id : String(index);
}

function formatAdminResourceColumnCell(column: AdminResourceColumn, record: AdminResourceRecord): string {
  if (column.format) {
    return column.format(record[column.key], record);
  }
  return formatAdminResourceCell(record[column.key]);
}

function formatAdminResourceCell(value: unknown): string {
  if (value === null || value === undefined || value === '') {
    return '-';
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return JSON.stringify(value);
}

/** 行操作溢出菜单：超出平铺上限的操作收进「更多」下拉，点击外部或 Esc 关闭。 */
function RowActionsMenu<TSectionId extends string, TGroup extends string>({
  actions,
  moreLabel,
  record,
  section,
}: {
  actions: readonly AdminResourceRowAction<TSectionId, TGroup>[];
  moreLabel: string;
  record: AdminResourceRecord;
  section: AdminResourceSection<TSectionId, TGroup>;
}) {
  const [open, setOpen] = useState(false);
  /** 菜单视口坐标（fixed 定位）：表格滚动容器会裁剪 absolute 菜单，故用视口定位。 */
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const dismiss = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const dismissFromKeyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    // 滚动时关闭：fixed 菜单不跟随滚动，避免错位悬空。
    const dismissOnScroll = () => setOpen(false);
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', dismissFromKeyboard);
    document.addEventListener('scroll', dismissOnScroll, true);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', dismissFromKeyboard);
      document.removeEventListener('scroll', dismissOnScroll, true);
    };
  }, [open]);

  const openMenu = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) {
      setOpen(true);
      return;
    }
    // 菜单右缘对齐按钮右缘；估算高度不足以放下时向上展开，避免超出视口底部。
    const estimatedHeight = actions.length * 36 + 16;
    const fitsBelow = rect.bottom + estimatedHeight <= window.innerHeight - 8;
    setPosition({
      top: fitsBelow ? rect.bottom + 4 : Math.max(8, rect.top - estimatedHeight - 4),
      left: rect.right,
    });
    setOpen(true);
  };

  return (
    <div ref={wrapperRef} className="relative">
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={moreLabel}
        className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
        onClick={open ? () => setOpen(false) : openMenu}
        ref={buttonRef}
        type="button"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open && position ? (
        <div
          className="fixed z-50 min-w-40 overflow-hidden rounded-md border border-slate-200 bg-white py-1 shadow-xl dark:border-white/10 dark:bg-[#252525]"
          role="menu"
          style={{ top: position.top, left: position.left, transform: 'translateX(-100%)' }}
        >
          {actions.map((action, index) => {
            const actionDisabled = action.isDisabled?.(record) ?? false;
            const actionTitle = typeof action.title === 'function' ? action.title(record) : action.title;
            return (
              <button
                className={`flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-white/10 ${action.tone === 'danger' ? 'text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-200'}`}
                disabled={actionDisabled}
                key={`${action.label}-${index}`}
                onClick={() => {
                  setOpen(false);
                  action.onClick(record, section);
                }}
                role="menuitem"
                title={actionTitle}
                type="button"
              >
                {action.icon}
                {action.label}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
