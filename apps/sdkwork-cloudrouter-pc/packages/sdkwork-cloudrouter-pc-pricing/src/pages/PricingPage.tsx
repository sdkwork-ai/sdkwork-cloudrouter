import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Scale, X } from 'lucide-react';
import { PricingCategoryNav } from '../components/PricingCategoryNav';
import { PricingCompareDrawer } from '../components/PricingCompareDrawer';
import { PricingFilters } from '../components/PricingFilters';
import { PricingPagination, PricingRateTable } from '../components/PricingRateTable';
import {
  PricingEmptyState,
  PricingErrorState,
  PricingGroupEmptyState,
  PricingLoadingState,
} from '../components/PricingState';
import { fetchOfficialPricingRates } from '../services/pricingService';
import { fetchPricingGroups, fetchPricingModelGroupMembership } from '../services/pricingGroupService';
import { compareKeyOf, groupRatesByModel, rateCategory } from '../types/compare';
import type {
  OfficialPricingCatalogResponse,
  OfficialPricingRate,
  OfficialPricingValueFacet,
  PricingCategoryCode,
} from '../types/pricing';
import {
  buildPricingGroupRateMatcher,
  buildPricingGroupTagFacets,
  buildPricingGroupsByModel,
  buildPricingGroupsByModelFromMembership,
  hasPricingGroupSelection,
  pricingRateCategories,
  resolveSelectedPricingGroups,
  type PricingGroupOption,
  type PricingGroupSelection,
  type PricingGroupTypeCode,
} from '../types/pricingGroup';
import { pricingRateIsActiveAt, pricingRateVariantKey, pricingRateVariantLabel } from '../types/pricingVariant';

const DEFAULT_PAGE_SIZE = 40;
const SEARCH_DEBOUNCE_MILLIS = 300;
const MISMATCH_HINT_MILLIS = 4000;

export function PricingPage() {
  const { t } = useTranslation();
  const [category, setCategory] = useState<PricingCategoryCode>('all');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [vendorCode, setVendorCode] = useState('');
  const [regionCode, setRegionCode] = useState('');
  const [meterCode, setMeterCode] = useState('');
  const [currencyCode, setCurrencyCode] = useState('');
  const [page, setPage] = useState(1);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [catalog, setCatalog] = useState<OfficialPricingCatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selectedRates, setSelectedRates] = useState<OfficialPricingRate[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [mismatchHint, setMismatchHint] = useState<string | null>(null);
  const [pricingGroups, setPricingGroups] = useState<PricingGroupOption[]>([]);
  const [groupCatalogState, setGroupCatalogState] = useState<'loading' | 'ready' | 'failed'>('loading');
  // 按模型 ID 查询的账号分组成员关系（后端权威口径）。null 表示目录不可用
  // （匿名访客或读取失败），此时回退到按分组声明的本地过滤。
  const [modelGroupMembership, setModelGroupMembership] = useState<Map<string, string[]> | null>(null);
  const [groupSelection, setGroupSelection] = useState<PricingGroupSelection>({
    types: [],
    tags: [],
    groupCodes: [],
  });
  // 厂商分类行需要在「已选中某厂商」时仍展示完整厂商列表：
  // 服务端 facet 会随 vendorCode 收窄，这里缓存无厂商筛选时的分类结果。
  const [vendorFacetCache, setVendorFacetCache] = useState<{
    key: string;
    vendors: readonly OfficialPricingValueFacet[];
  }>({ key: '', vendors: [] });
  const mismatchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (mismatchTimerRef.current !== null) window.clearTimeout(mismatchTimerRef.current);
    };
  }, []);

  // 分组目录只加载一次：读取失败时静默降级为「无分组筛选」，不影响官方价格。
  useEffect(() => {
    const controller = new AbortController();
    fetchPricingGroups(controller.signal)
      .then((groups) => {
        if (controller.signal.aborted) return;
        setPricingGroups(groups);
        setGroupCatalogState('ready');
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setPricingGroups([]);
        setGroupCatalogState('failed');
      });
    return () => controller.abort();
  }, []);

  // 模型分组成员关系只加载一次：登录会话下按模型 ID 权威查询每个模型实际被
  // 哪些账号分组支持；匿名/失败时静默回退声明口径，不影响官方价格。
  useEffect(() => {
    const controller = new AbortController();
    fetchPricingModelGroupMembership(controller.signal)
      .then((membership) => {
        if (!controller.signal.aborted) setModelGroupMembership(membership);
      })
      .catch(() => {
        if (!controller.signal.aborted) setModelGroupMembership(null);
      });
    return () => controller.abort();
  }, []);

  const groupTagFacets = useMemo(() => buildPricingGroupTagFacets(pricingGroups), [pricingGroups]);
  const groupFilterActive = hasPricingGroupSelection(groupSelection);
  const groupMatcher = useMemo(
    () => buildPricingGroupRateMatcher(pricingGroups, groupSelection),
    [groupSelection, pricingGroups],
  );
  // 表格列：未筛选时展示全部公开分组，筛选后只保留命中的分组列。
  const activeGroups = useMemo(
    () => (groupFilterActive ? resolveSelectedPricingGroups(pricingGroups, groupSelection) : pricingGroups),
    [groupFilterActive, groupSelection, pricingGroups],
  );

  const showMismatchHint = (categoryCode: PricingCategoryCode) => {
    setMismatchHint(t('pricing.compare.mismatch', { category: t(`pricing.category.${categoryCode}`) }));
    if (mismatchTimerRef.current !== null) window.clearTimeout(mismatchTimerRef.current);
    mismatchTimerRef.current = window.setTimeout(() => setMismatchHint(null), MISMATCH_HINT_MILLIS);
  };

  const selectedKeys = useMemo(() => new Set(selectedRates.map(compareKeyOf)), [selectedRates]);
  const selectionCategory = selectedRates.length > 0 ? rateCategory(selectedRates[0]) : null;

  const toggleSelection = (rate: OfficialPricingRate) => {
    const key = compareKeyOf(rate);
    if (selectedKeys.has(key)) {
      setSelectedRates((current) => current.filter((selected) => compareKeyOf(selected) !== key));
      return;
    }
    const nextCategory = rateCategory(rate);
    if (selectionCategory !== null && selectionCategory !== nextCategory) {
      showMismatchHint(selectionCategory);
      return;
    }
    // 选同一 model 的全部 rate（多张计量行），比价弹窗才能完整列出各计量项价格。
    const allRatesForModel = (catalog?.items ?? []).filter((item) => compareKeyOf(item) === key);
    setSelectedRates((current) => [...current, ...allRatesForModel]);
  };

  const clearSelection = () => {
    setSelectedRates([]);
    setCompareOpen(false);
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPage(1);
    }, SEARCH_DEBOUNCE_MILLIS);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    fetchOfficialPricingRates(
      {
        category,
        searchQuery,
        vendorCode,
        regionCode,
        meterCode,
        currencyCode,
        page,
        pageSize: DEFAULT_PAGE_SIZE,
      },
      controller.signal,
    )
      .then((nextCatalog) => {
        if (!controller.signal.aborted) setCatalog(nextCatalog);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [category, currencyCode, meterCode, page, regionCode, reloadVersion, searchQuery, vendorCode]);

  const categoryCounts = useMemo(
    () => new Map((catalog?.groups ?? []).map((group) => [group.code, group.count])),
    [catalog?.groups],
  );
  const vendorFacetKey = `${category}|${searchQuery}|${regionCode}|${meterCode}|${currencyCode}`;
  useEffect(() => {
    if (!catalog || vendorCode !== '') return;
    setVendorFacetCache({ key: vendorFacetKey, vendors: catalog.vendors });
  }, [catalog, vendorCode, vendorFacetKey]);
  const vendorFacets = vendorCode !== '' && vendorFacetCache.key === vendorFacetKey
    ? vendorFacetCache.vendors
    : (catalog?.vendors ?? []);
  const totalItems = catalog?.pageInfo.totalItems ?? '0';
  // 模型行身份（vendor + 模型拼写 + 价格分类）：权威成员关系与回退口径共用。
  const modelIdentities = useMemo(
    () =>
      groupRatesByModel(catalog?.items ?? []).map((model) => {
        const models = new Set<string>();
        const categories = new Set<string>();
        for (const rate of model.rates) {
          models.add(rate.catalogKey?.trim() || rate.resourceCode);
          for (const category of pricingRateCategories(rate)) {
            categories.add(category);
          }
        }
        return {
          key: model.key,
          vendorCode: model.rates[0]?.vendorCode ?? '',
          models: [...models],
          categories: [...categories],
        };
      }),
    [catalog?.items],
  );
  // 权威口径：按模型 ID 查询每个模型实际被哪些账号分组支持（目录可用时）。
  // 分组筛选生效时展示列与可见行都与所选分组取交集；无任何分组支持的模型
  // 得到空数组，只渲染官方卡片。目录不可用（匿名/失败）时为 null 走回退口径。
  const authoritativeGroupsByModel = useMemo(() => {
    if (modelGroupMembership === null) return null;
    return buildPricingGroupsByModelFromMembership(pricingGroups, modelIdentities, modelGroupMembership);
  }, [modelGroupMembership, modelIdentities, pricingGroups]);
  const visibleItems = useMemo(() => {
    const items = catalog?.items ?? [];
    if (authoritativeGroupsByModel !== null) {
      if (!groupFilterActive) return items;
      const activeCodes = new Set(activeGroups.map((group) => group.code));
      return items.filter((rate) =>
        (authoritativeGroupsByModel.get(compareKeyOf(rate)) ?? []).some((group) => activeCodes.has(group.code)),
      );
    }
    return items.filter((rate) => groupMatcher(rate));
  }, [activeGroups, authoritativeGroupsByModel, catalog?.items, groupFilterActive, groupMatcher]);
  // 每个模型行实际支持的分组：权威成员关系优先（按模型 ID 查得），不可用时
  // 用供应范围索引按分组声明一次算齐。表格只查表，不逐行重扫全部分组。
  const groupsByModel = useMemo(() => {
    if (authoritativeGroupsByModel !== null) {
      if (!groupFilterActive) return authoritativeGroupsByModel;
      const activeCodes = new Set(activeGroups.map((group) => group.code));
      return new Map(
        [...authoritativeGroupsByModel].map(([key, groups]) => [
          key,
          groups.filter((group) => activeCodes.has(group.code)),
        ]),
      );
    }
    const identities = groupRatesByModel(visibleItems).map((model) => {
      const models = new Set<string>();
      const categories = new Set<string>();
      for (const rate of model.rates) {
        models.add(rate.catalogKey?.trim() || rate.resourceCode);
        for (const category of pricingRateCategories(rate)) {
          categories.add(category);
        }
      }
      return {
        key: model.key,
        vendorCode: model.rates[0]?.vendorCode ?? '',
        models: [...models],
        categories: [...categories],
      };
    });
    return buildPricingGroupsByModel(activeGroups, identities);
  }, [activeGroups, authoritativeGroupsByModel, groupFilterActive, visibleItems]);
  const changeCategory = (nextCategory: PricingCategoryCode) => {
    setCategory(nextCategory);
    setPage(1);
  };
  const clearFilters = () => {
    setSearchInput('');
    setSearchQuery('');
    setVendorCode('');
    setRegionCode('');
    setMeterCode('');
    setCurrencyCode('');
    setGroupSelection({ types: [], tags: [], groupCodes: [] });
    setPage(1);
  };
  const clearGroupFilters = () => {
    setGroupSelection({ types: [], tags: [], groupCodes: [] });
    setPage(1);
  };
  const changeGroupTypes = (types: PricingGroupTypeCode[]) => {
    setGroupSelection((current) => ({ ...current, types }));
    setPage(1);
  };
  const changeGroupTags = (tags: string[]) => {
    setGroupSelection((current) => ({ ...current, tags }));
    setPage(1);
  };
  const changeGroupCodes = (groupCodes: string[]) => {
    setGroupSelection((current) => ({ ...current, groupCodes }));
    setPage(1);
  };
  const updateFilter = (setter: (value: string) => void) => (value: string) => {
    setter(value);
    setPage(1);
  };
  const timeWindowRates = useMemo(
    () => (catalog?.items ?? []).filter((rate) => pricingRateVariantKey(rate) !== 'standard'),
    [catalog?.items],
  );
  const activeTimeWindowRate = timeWindowRates.find((rate) => pricingRateIsActiveAt(rate));

  return (
    <main className="min-h-[calc(100vh-var(--sdkwork-portal-navbar-height,4rem))] bg-slate-50 text-slate-950 dark:bg-[#080808] dark:text-white">
      <section className="border-b border-slate-200 bg-white dark:border-white/10 dark:bg-[#0d0d0d]">
        <div className="mx-auto w-full px-4 py-7 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold text-slate-950 dark:text-white">{t('pricing.title')}</h1>
              <p className="mt-1 max-w-3xl text-sm text-slate-500 dark:text-slate-400">{t('pricing.subtitle')}</p>
              {timeWindowRates.length > 0 ? (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-medium text-amber-700 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300">
                    {t('pricing.policy.timeWindow')}
                  </span>
                  <span className="max-w-2xl text-slate-500 dark:text-slate-400">{t('pricing.note.timeWindow')}</span>
                  {activeTimeWindowRate ? <ActiveWindowBadge rate={activeTimeWindowRate} /> : null}
                </div>
              ) : null}
            </div>
            <div className="text-right text-sm font-medium tabular-nums text-slate-500 dark:text-slate-400">
              <div>{t('pricing.results', { count: totalItems })}</div>
              {groupFilterActive && !loading && !failed ? (
                <div className="mt-0.5 text-xs font-normal text-slate-400">
                  {t('pricing.groups.filtered', { count: visibleItems.length })}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto flex w-full gap-8 px-4 py-6 sm:px-6 lg:px-8">
        <PricingCategoryNav activeCategory={category} counts={categoryCounts} onChange={changeCategory} />
        <section className="min-w-0 flex-1" aria-live="polite">
          <div className="mb-5 lg:hidden">
            <PricingCategoryNav mobile activeCategory={category} counts={categoryCounts} onChange={changeCategory} />
          </div>
          <PricingFilters
            searchQuery={searchInput}
            vendorCode={vendorCode}
            regionCode={regionCode}
            meterCode={meterCode}
            currencyCode={currencyCode}
            vendors={vendorFacets}
            regions={catalog?.regions ?? []}
            meters={catalog?.meters ?? []}
            currencies={catalog?.currencies ?? []}
            groups={pricingGroups}
            groupTagFacets={groupTagFacets}
            groupSelection={groupSelection}
            groupState={groupCatalogState}
            onSearchChange={setSearchInput}
            onVendorChange={updateFilter(setVendorCode)}
            onRegionChange={updateFilter(setRegionCode)}
            onMeterChange={updateFilter(setMeterCode)}
            onCurrencyChange={updateFilter(setCurrencyCode)}
            onGroupTypesChange={changeGroupTypes}
            onGroupTagsChange={changeGroupTags}
            onGroupCodesChange={changeGroupCodes}
            onClearGroups={clearGroupFilters}
            onClear={clearFilters}
          />

          {selectedRates.length > 0 ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-lobster-500/30 bg-lobster-500/[0.04] px-4 py-3 dark:border-lobster-500/25 dark:bg-lobster-500/[0.06]">
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-lobster-500/10 text-lobster-500">
                  <Scale className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {t('pricing.compare.selected', { count: selectedRates.length })}
                    {selectionCategory ? (
                      <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400">
                        {t(`pricing.category.${selectionCategory}`)}
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{t('pricing.compare.selectHint')}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {mismatchHint ? (
                  <span className="max-w-56 truncate rounded-md bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-300" role="status">
                    {mismatchHint}
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={clearSelection}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 px-3 text-sm font-medium text-slate-600 hover:border-slate-400 hover:text-slate-950 dark:border-white/10 dark:text-slate-300 dark:hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  {t('pricing.compare.clear')}
                </button>
                <button
                  type="button"
                  onClick={() => setCompareOpen(true)}
                  disabled={selectedRates.length < 2}
                  title={selectedRates.length < 2 ? t('pricing.compare.selectMore') : undefined}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-lobster-500 px-4 text-sm font-semibold text-white transition-colors hover:bg-lobster-600 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lobster-500/50"
                >
                  <Scale className="h-4 w-4" aria-hidden="true" />
                  {t('pricing.compare.start')}
                </button>
              </div>
            </div>
          ) : null}

          <div className="mt-5">
            {loading ? <PricingLoadingState /> : null}
            {!loading && failed ? <PricingErrorState onRetry={() => setReloadVersion((version) => version + 1)} /> : null}
            {!loading && !failed && catalog?.items.length === 0 ? <PricingEmptyState /> : null}
            {!loading && !failed && catalog && catalog.items.length > 0 && visibleItems.length === 0 ? (
              <PricingGroupEmptyState onClear={clearGroupFilters} />
            ) : null}
            {!loading && !failed && catalog && visibleItems.length > 0 ? (
              <>
                <PricingRateTable
                  items={visibleItems}
                  selectedKeys={selectedKeys}
                  onToggleSelection={toggleSelection}
                  groupsByModel={groupsByModel}
                />
                <PricingPagination
                  page={catalog.pageInfo.page ?? page}
                  totalPages={catalog.pageInfo.totalPages}
                  hasMore={catalog.pageInfo.hasMore ?? false}
                  onPageChange={setPage}
                />
              </>
            ) : null}
          </div>
        </section>
      </div>

      <PricingCompareDrawer
        open={compareOpen}
        selections={selectedRates}
        onRemove={(key) => setSelectedRates((current) => current.filter((selected) => compareKeyOf(selected) !== key))}
        onClear={clearSelection}
        onClose={() => setCompareOpen(false)}
      />
    </main>
  );
}

function ActiveWindowBadge({ rate }: { rate: OfficialPricingRate }) {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
      {t('pricing.variant.activeNow', {
        variant: pricingRateVariantLabel(rate, t),
        defaultValue: 'Now: {{variant}}',
      })}
    </span>
  );
}
