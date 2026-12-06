import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { CircleDollarSign, Copy, Edit3, Layers, Plus, RefreshCw, Search, ShieldOff, Star, Tags, Trash2, Calculator } from 'lucide-react';
import { AdminTableShell, ConfirmDialog } from '@sdkwork/cloudroutes-pc-commons';
import { formatDecimalDisplay } from '@sdkwork/cloudroutes-pc-commons/runtime';
import { normalizeBillingPolicy, type BillingPolicy } from './billingPolicy';
import { useTranslation } from 'react-i18next';
import type {
  CreateUpstreamAccountGroupRequest,
  UpdateUpstreamAccountGroupRequest,
  UpstreamAccountGroup,
  UpstreamAccountGroupModelListEntry,
  UpstreamResourceCatalogResponse,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import { upstreamService, listOfficialPricingRates, previewUpstreamAccountGroupInitialization, type OfficialPricingRateItem } from './upstreamService';
import { GroupPriceTab } from './groupPriceTab';
import { AccountGroupTagManager } from './accountGroupTagManager';
import {
  groupPriceDraftFrom,
  groupPriceDraftToInput,
  parseGroupPriceDrafts,
  type GroupPriceDraft,
} from './groupPriceDraft';
import { GroupResourcesModal, GroupRouteExplainModal } from './groupAccessModals';
import { GroupResourcePricesModal } from './groupResourcePricesModal';
import { GroupBillingTestPanel } from './groupBillingTestPanel';
import {
  dangerButtonClass,
  EMPTY_MULTIPLIER_RANGE,
  errorMessage,
  errorMessageI18n,
  Field,
  GroupTypeFilter,
  type GroupTypeFilterValue,
  hasMultiplierFilter,
  InlineError,
  inputClass,
  matchesMultiplierRange,
  matchesTagFilter,
  Modal,
  ModelAccessListEditor,
  MultiplierRangeFilter,
  type MultiplierRangeValue,
  MultiplierValueFilter,
  normalizeModelList,
  primaryButtonClass,
  resolveGroupDisplayName,
  SearchBox,
  secondaryButtonClass,
  selectClass,
  StatusBadge,
  type AccountGroupTagOption,
  TableState,
  TagBadge,
  TagFilter,
  TagMultiSelect,
  tagOptionFromApi,
  textAreaClass,
  UpstreamPageShell,
} from './components';
import { loadAccountGroupSnapshot } from './accountGroupPagination';
import { buildDecimalFacetOptions, matchesDecimalFacet } from './decimalFacet';

type TranslationFunction = ReturnType<typeof useTranslation>['t'];

/**
 * Maximum tags one group may carry.
 *
 * Deliberately decoupled from the dictionary size (the backend allows 20): the
 * old value was the length of the built-in enum, so adding a dictionary entry
 * silently did not raise the per-group limit.
 */
const MAX_GROUP_TAGS = 20;

export function UpstreamAccountGroupAdmin() {
  return (
    <UpstreamPageShell>
      <AccountGroupAdminPanel />
    </UpstreamPageShell>
  );
}

export function AccountGroupAdminPanel() {
  const { t, i18n } = useTranslation();
  const [items, setItems] = useState<UpstreamAccountGroup[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<GroupTypeFilterValue>('all');
  const [multiplierRange, setMultiplierRange] = useState<MultiplierRangeValue>(EMPTY_MULTIPLIER_RANGE);
  const [multiplierValue, setMultiplierValue] = useState('');
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  // 标签字典来自接口：内置与自定义标签、译文、颜色都以服务端为准。
  // `includeDisabled` 让已停用的标签在列表里仍能显示译文（历史分组可能还挂着它）。
  const [tagOptions, setTagOptions] = useState<AccountGroupTagOption[]>([]);
  const loadTags = useCallback(async () => {
    try {
      const rows = await upstreamService.accountGroupTags.list();
      setTagOptions(rows.map(tagOptionFromApi));
    } catch {
      // 字典不可用时保留空列表：徽标退回显示代码，页面仍可用。
      setTagOptions([]);
    }
  }, []);
  useEffect(() => { void loadTags(); }, [loadTags]);
  const tagOptionByCode = useMemo(() => new Map(tagOptions.map((option) => [option.code, option])), [tagOptions]);
  const selectableTags = useMemo(() => tagOptions.filter((option) => option.status === 1), [tagOptions]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<UpstreamAccountGroup | null | undefined>(undefined);
  const [priceTarget, setPriceTarget] = useState<UpstreamAccountGroup | null>(null);
  const [copying, setCopying] = useState<UpstreamAccountGroup | null>(null);
  const [blacklistTarget, setBlacklistTarget] = useState<UpstreamAccountGroup | null>(null);
  const [resourceTarget, setResourceTarget] = useState<UpstreamAccountGroup | null>(null);
  const [explainTarget, setExplainTarget] = useState<UpstreamAccountGroup | null>(null);
  const [billingTestTarget, setBillingTestTarget] = useState<UpstreamAccountGroup | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UpstreamAccountGroup | null>(null);
  const [defaultTarget, setDefaultTarget] = useState<UpstreamAccountGroup | null>(null);
  const [tagsTarget, setTagsTarget] = useState<UpstreamAccountGroup | null>(null);
  const [tagManagerOpen, setTagManagerOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // 分组列表按页拉全：标签/类型/倍率筛选都在客户端生效，
      // 只取第一页会让筛选结果与总数不一致（历史上被 200 条上限静默截断）。
      const snapshot = await loadAccountGroupSnapshot((page, pageSize) =>
        upstreamService.accountGroups.list({ page, pageSize, q: appliedQuery || undefined }));
      setItems(snapshot.items);
      setTotalCount(snapshot.total);
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setLoading(false);
    }
  }, [appliedQuery, t]);

  useEffect(() => { void load(); }, [load]);

  const submitGroup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(event.currentTarget);
    try {
      const input = groupInput(form, t);
      const pricesDirty = String(form.get('groupPricesDirty') ?? '') === '1';
      const priceItems = pricesDirty ? parseGroupPriceDrafts(form.get('groupPrices')) : [];
      if (editing) {
        // The tag dictionary makes `tags` free-form; the generated contract still
        // narrows the write model to the legacy built-in vocabulary.
        const updated = await upstreamService.accountGroups.update(
          editing,
          input as UpdateUpstreamAccountGroupRequest,
        );
        if (pricesDirty) {
          try {
            await upstreamService.accountGroups.replacePrices(updated.id, { items: priceItems }, String(updated.version ?? ''));
          } catch (cause) {
            setEditing(updated);
            await load();
            throw new Error(t('admin.upstream.accountGroup.prices.tab.saveFailed', {
              message: errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t),
            }));
          }
        }
        setEditing(undefined);
      } else {
        const created = await upstreamService.accountGroups.create(input);
        if (pricesDirty) {
          try {
            await upstreamService.accountGroups.replacePrices(created.id, { items: priceItems }, String(created.version ?? ''));
          } catch (cause) {
            setCopying(null);
            setEditing(created);
            await load();
            throw new Error(t('admin.upstream.accountGroup.prices.tab.saveFailed', {
              message: errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t),
            }));
          }
        }
        setCopying(null);
      }
      await load();
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setBusy(false);
    }
  };

  const deleteGroup = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setError(null);
    try {
      await upstreamService.accountGroups.delete(deleteTarget);
      setDeleteTarget(null);
      await load();
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setBusy(false);
    }
  };

  const setDefaultGroup = async () => {
    if (!defaultTarget) return;
    setBusy(true);
    setError(null);
    try {
      await upstreamService.accountGroups.update(defaultTarget, { isDefault: true });
      setDefaultTarget(null);
      await load();
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setBusy(false);
    }
  };

  const visibleItems = useMemo(() => {
    let next = typeFilter === 'all' ? items : items.filter((group) => group.groupType === typeFilter);
    if (multiplierValue !== '') next = next.filter((group) => matchesDecimalFacet(group.saleMultiplier, multiplierValue));
    else if (hasMultiplierFilter(multiplierRange)) next = next.filter((group) => matchesMultiplierRange(group, multiplierRange));
    if (tagFilter.length > 0) next = next.filter((group) => matchesTagFilter(group, tagFilter));
    return next;
  }, [items, typeFilter, multiplierRange, multiplierValue, tagFilter]);

  const listFiltered = typeFilter !== 'all' || hasMultiplierFilter(multiplierRange) || multiplierValue !== '' || tagFilter.length > 0;

  const multiplierOptions = useMemo(() => buildDecimalFacetOptions(items, (group) => group.saleMultiplier), [items]);

  // 精确倍率与区间过滤互斥：选择倍率时清空区间，输入区间时清空精确倍率。
  const changeMultiplierValue = (next: string) => {
    setMultiplierValue(next);
    if (next !== '') setMultiplierRange(EMPTY_MULTIPLIER_RANGE);
  };

  const changeMultiplierRange = (next: MultiplierRangeValue) => {
    setMultiplierRange(next);
    if (hasMultiplierFilter(next)) setMultiplierValue('');
  };

  /** 标签筛选 chips 的分组计数（按当前加载的全部分组统计）。 */
  const tagCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const group of items) {
      for (const tag of new Set(group.tags ?? [])) {
        counts[tag] = (counts[tag] ?? 0) + 1;
      }
    }
    return counts;
  }, [items]);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchBox value={query} placeholder={t('admin.upstream.accountGroup.search.placeholder')} onChange={setQuery} onSubmit={setAppliedQuery} />
        <div className="flex gap-2"><button type="button" className={secondaryButtonClass} onClick={() => void load()} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />{t('common.actions.refresh')}</button><button type="button" className={primaryButtonClass} onClick={() => setEditing(null)}><Plus className="h-4 w-4" />{t('admin.upstream.accountGroup.actions.new')}</button></div>
      </div>
      <GroupTypeFilter value={typeFilter} onChange={setTypeFilter} />
      <TagFilter value={tagFilter} onChange={setTagFilter} counts={tagCounts} tags={selectableTags} />
      <button type="button" className={secondaryButtonClass} onClick={() => setTagManagerOpen(true)}>
        {t('admin.upstream.accountGroup.tagManager.manage')}
      </button>
      <MultiplierValueFilter options={multiplierOptions} value={multiplierValue} onChange={changeMultiplierValue} />
      <MultiplierRangeFilter value={multiplierRange} onChange={changeMultiplierRange} />
      <InlineError message={editing === undefined && !copying ? error : null} />
      <AdminTableShell>
        <table className="w-full min-w-[1320px] text-left text-sm">
          <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase text-slate-500 dark:bg-[#111] dark:text-slate-400"><tr><th className="px-4 py-3">{t('admin.upstream.accountGroup.table.group')}</th><th className="px-4 py-3">{t('admin.upstream.accountGroup.table.tags')}</th><th className="px-4 py-3">{t('admin.upstream.accountGroup.table.modelScope')}</th><th className="px-4 py-3">{t('admin.upstream.accountGroup.table.routingStrategy')}</th><th className="px-4 py-3">{t('admin.upstream.accountGroup.table.fallback')}</th><th className="px-4 py-3">{t('admin.upstream.accountGroup.table.saleMultiplier')}</th><th className="px-4 py-3">{t('admin.upstream.accountGroup.table.status')}</th><th className="px-4 py-3 text-right">{t('admin.upstream.accountGroup.table.actions')}</th></tr></thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {visibleItems.length === 0 ? <TableState loading={loading} empty={t(listFiltered ? 'admin.upstream.accountGroup.filter.empty' : 'admin.upstream.accountGroup.empty')} colSpan={8} /> : visibleItems.map((group) => (
              <tr key={group.id} className="text-slate-700 hover:bg-slate-50/80 dark:text-slate-200 dark:hover:bg-white/[0.03]">
                <td className="px-4 py-3"><span className="flex items-center gap-2"><span className="block font-semibold text-slate-900 dark:text-white">{resolveGroupDisplayName(group, i18n.language)}</span>{group.isDefault ? <span className="rounded-full bg-lobster-50 px-2 py-0.5 text-xs font-semibold text-lobster-700 dark:bg-lobster-500/10 dark:text-lobster-300">{t('admin.upstream.accountGroup.table.default')}</span> : null}</span><span className="block font-mono text-xs text-slate-500">{group.groupCode}</span></td>
                <td className="px-4 py-3"><div className="flex max-w-44 flex-wrap gap-1">{group.tags?.map((tag) => <TagBadge key={tag} code={tag} tag={tagOptionByCode.get(tag)} small />)}</div></td>
                <td className="px-4 py-3"><GroupModelScopeCell group={group} /></td>
                <td className="px-4 py-3">{labelStrategy(group.routingStrategy, t)}</td><td className="px-4 py-3">{labelFallback(group.fallbackMode, t)}</td><td className="px-4 py-3 font-mono">×{formatDecimalDisplay(group.saleMultiplier)}</td><td className="px-4 py-3"><StatusBadge status={group.status} /></td>
                <td className="px-4 py-3"><div className="flex justify-end gap-1">{!group.isDefault ? <button type="button" className={secondaryButtonClass} onClick={() => setDefaultTarget(group)} title={t('admin.upstream.accountGroup.actions.setDefault')}><Star className="h-4 w-4" /></button> : null}<button type="button" className={secondaryButtonClass} onClick={() => setResourceTarget(group)} title={t('admin.upstream.accountGroup.actions.resources')}><Layers className="h-4 w-4" /></button><button type="button" className={secondaryButtonClass} onClick={() => setPriceTarget(group)} title={t('admin.upstream.accountGroup.actions.prices')}><CircleDollarSign className="h-4 w-4" /></button><button type="button" className={secondaryButtonClass} onClick={() => setBillingTestTarget(group)} title={t('admin.upstream.accountGroup.actions.billingTest')}><Calculator className="h-4 w-4" /></button><button type="button" className={secondaryButtonClass} onClick={() => setExplainTarget(group)} title={t('admin.upstream.accountGroup.actions.explain')}><Search className="h-4 w-4" /></button><button type="button" className={dangerButtonClass} onClick={() => setBlacklistTarget(group)} title={t('admin.upstream.accountGroup.actions.modelBlacklist')}><ShieldOff className="h-4 w-4" /></button><button type="button" className={secondaryButtonClass} onClick={() => setTagsTarget(group)} title={t('admin.upstream.accountGroup.actions.tags')}><Tags className="h-4 w-4" /></button><button type="button" className={secondaryButtonClass} onClick={() => setCopying(group)} title={t('admin.upstream.accountGroup.actions.copy')}><Copy className="h-4 w-4" /></button><button type="button" className={secondaryButtonClass} onClick={() => setEditing(group)} title={t('common.actions.edit')}><Edit3 className="h-4 w-4" /></button><button type="button" className={dangerButtonClass} onClick={() => setDeleteTarget(group)} title={t('common.actions.delete')}><Trash2 className="h-4 w-4" /></button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
        {totalCount > items.length ? (
          <p className="px-4 py-3 text-xs text-amber-600 dark:text-amber-400">
            {t('admin.upstream.common.truncated', 'Showing {{shown}} of {{total}} account groups; refine the search to reach the rest.', { shown: items.length, total: totalCount })}
          </p>
        ) : null}
      </AdminTableShell>
      {editing !== undefined ? <AccountGroupModal group={editing} busy={busy} error={error} onSubmit={submitGroup} onClose={() => setEditing(undefined)} /> : null}
      {copying ? <AccountGroupModal group={copying} copying busy={busy} error={error} onSubmit={submitGroup} onClose={() => setCopying(null)} /> : null}
      {blacklistTarget ? <GroupModelBlacklistModal group={blacklistTarget} onSaved={(group) => setItems((current) => current.map((item) => item.id === group.id ? group : item))} onClose={() => setBlacklistTarget(null)} /> : null}
      {resourceTarget ? <GroupResourcesModal group={resourceTarget} onSaved={(group) => { setItems((current) => current.map((item) => item.id === group.id ? group : item)); setResourceTarget(null); }} onClose={() => setResourceTarget(null)} /> : null}
{priceTarget ? <GroupResourcePricesModal group={priceTarget} onSaved={(group) => { setItems((current) => current.map((item) => (item.id === group.id ? group : item))); setPriceTarget(null); }} onClose={() => setPriceTarget(null)} /> : null}
      {explainTarget ? <GroupRouteExplainModal group={explainTarget} onClose={() => setExplainTarget(null)} /> : null}
      {billingTestTarget ? <GroupBillingTestPanel group={billingTestTarget} onClose={() => setBillingTestTarget(null)} /> : null}
      {deleteTarget ? <ConfirmDialog title={t('admin.upstream.accountGroup.delete.title')} description={t('admin.upstream.accountGroup.delete.description', { name: resolveGroupDisplayName(deleteTarget, i18n.language) })} confirmLabel={t('common.actions.delete')} tone="danger" isBusy={busy} onCancel={() => setDeleteTarget(null)} onConfirm={() => void deleteGroup()} /> : null}
      {defaultTarget ? <ConfirmDialog title={t('admin.upstream.accountGroup.setDefault.title')} description={t('admin.upstream.accountGroup.setDefault.description', { name: resolveGroupDisplayName(defaultTarget, i18n.language) })} confirmLabel={t('admin.upstream.accountGroup.actions.setDefault')} isBusy={busy} onCancel={() => setDefaultTarget(null)} onConfirm={() => void setDefaultGroup()} /> : null}
      {tagsTarget ? <GroupTagsModal group={tagsTarget} tags={tagOptions} onSaved={(group) => setItems((current) => current.map((item) => item.id === group.id ? group : item))} onClose={() => setTagsTarget(null)} /> : null}
      {tagManagerOpen ? <AccountGroupTagManager onSaved={() => void loadTags()} onClose={() => setTagManagerOpen(false)} /> : null}
    </div>
  );
}

export function AccountGroupModal({ group, copying, busy, error: submitError, onSubmit, onClose }: { group: UpstreamAccountGroup | null; copying?: boolean; busy: boolean; error?: string | null; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const [selectedTags, setSelectedTags] = useState<string[]>(group?.tags ?? []);
  // The dialog loads the dictionary itself: it is also opened standalone (copy /
  // edit), so it cannot rely on the list page having loaded the tags.
  const [tagOptions, setTagOptions] = useState<AccountGroupTagOption[]>([]);
  useEffect(() => {
    let cancelled = false;
    void upstreamService.accountGroupTags
      .list()
      .then((rows) => { if (!cancelled) setTagOptions(rows.map(tagOptionFromApi)); })
      .catch(() => { if (!cancelled) setTagOptions([]); });
    return () => { cancelled = true; };
  }, []);

  // 模型黑白名单：创建/编辑/复制时可直接管理（结构 {vendorCode, models}，随主请求提交）
  const [modelBlacklist, setModelBlacklist] = useState<UpstreamAccountGroupModelListEntry[]>(() => group?.modelBlacklist ?? []);
  // 白名单是分组唯一的「允许清单」：原「支持范围」页签已并入这里。选择
  // vendor 时会自动填入该 vendor 在**当前分组类型**下的全部模型。
  const [modelWhitelist, setModelWhitelist] = useState<UpstreamAccountGroupModelListEntry[]>(() => group?.modelWhitelist ?? []);
  // 右侧模型访问控制分两个 tab：允许模型（白名单）、禁止模型（黑名单）。
  const [accessTab, setAccessTab] = useState<'allowed' | 'forbidden' | 'price'>('allowed');
  // 分组类型决定白名单里能列出哪些模型（LLM 分组只列文本模型）；新建默认 LLM。
  const [groupType, setGroupType] = useState<string>(() => group?.groupType ?? 'llm');
  /** 按 vendor + 分组类型缓存候选模型；null = 目录不可用（回退自由输入）。 */
  const [, setModelSuggestions] = useState<Record<string, string[] | null>>({});
  const suggestionsRef = useRef<Record<string, string[] | null>>({});
  const [saleMultiplier, setSaleMultiplier] = useState(() => formatDecimalDisplay(group?.saleMultiplier, '1'));
  const [billingPolicy, setBillingPolicy] = useState<BillingPolicy>(() =>
    normalizeBillingPolicy((group as (UpstreamAccountGroup & { billingPolicy?: BillingPolicy | null }) | null)?.billingPolicy));
  const [officialRates, setOfficialRates] = useState<OfficialPricingRateItem[]>([]);
  const [ratesLoading, setRatesLoading] = useState(true);
  const [priceDrafts, setPriceDrafts] = useState<GroupPriceDraft[]>([]);
  const [priceDirty, setPriceDirty] = useState(false);
  const [priceLoading, setPriceLoading] = useState(false);
  const [priceError, setPriceError] = useState<string | null>(null);
  // 支持范围已并入白名单：这两个值只用于「价格」页签按模型定价（只读），
  // 不再单独编辑；保存时由白名单派生（见 groupInput）。
  const [supportedVendors] = useState<string[]>(() => group?.supportedVendors ?? []);
  const [supportedModels] = useState<UpstreamAccountGroupModelListEntry[]>(() => group?.supportedModels ?? []);
  const [catalog, setCatalog] = useState<UpstreamResourceCatalogResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    void upstreamService.fetchResourceCatalog()
      .then((value) => {
        if (!cancelled && value && Array.isArray(value.resources)) setCatalog(value);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  // 白名单里每个已选 vendor 在该分组类型下的候选模型：服务端按 modalityCode /
  // capabilities 过滤，前端不重复实现这套词表映射。缓存键含分组类型，切换
  // 类型时自然失效；已选 vendor 在切换后也会按新类型重新拉取。
  const whitelistVendors = useMemo(
    () => [...new Set(modelWhitelist.map((entry) => entry.vendorCode.trim()).filter(Boolean))],
    [modelWhitelist],
  );
  useEffect(() => {
    if (whitelistVendors.length === 0) return undefined;
    let cancelled = false;
    // Bounded concurrency: a group may list many vendors, and firing one preview
    // per vendor at once turns into a request burst against the catalog.
    const queue = [...whitelistVendors];
    const worker = async () => {
      for (;;) {
        const vendorCode = queue.shift();
        if (vendorCode === undefined || cancelled) return;
        const cacheKey = `${groupType}:${vendorCode}`;
        if (cacheKey in suggestionsRef.current) continue;
        try {
          const preview = await previewUpstreamAccountGroupInitialization({
            vendorCodes: [vendorCode],
            groupType: groupType as 'mixed' | 'llm' | 'image' | 'video' | 'audio' | 'music' | 'other',
          });
          const models = preview.models.find((entry) => entry.vendorCode === vendorCode)?.models ?? [];
          suggestionsRef.current[cacheKey] = models;
        } catch {
          // 目录不可用时回退为自由输入，不把白名单卡死。
          suggestionsRef.current[cacheKey] = null;
        }
      }
    };
    void Promise.all(Array.from({ length: Math.min(3, whitelistVendors.length) }, worker)).then(() => {
      if (!cancelled) setModelSuggestions({ ...suggestionsRef.current });
    });
    return () => { cancelled = true; };
  }, [groupType, whitelistVendors]);

  // 选中 vendor 即按当前分组类型取该 vendor 的全部模型。选择动作发生在 effect
  // 之前（此时该 vendor 还不在白名单里），所以这里单独提供同步取候选的入口。
  const suggestModels = useCallback((vendorCode: string): string[] | null => {
    const cacheKey = `${groupType}:${vendorCode}`;
    if (cacheKey in suggestionsRef.current) return suggestionsRef.current[cacheKey];
    // 首次选择：先发起请求，拿到后写入缓存并触发重渲染；期间返回 null 让
    // 编辑器回退为自由输入，不影响主流程。
    void previewUpstreamAccountGroupInitialization({
      vendorCodes: [vendorCode],
      groupType: groupType as 'mixed' | 'llm' | 'image' | 'video' | 'audio' | 'music' | 'other',
    })
      .then((preview) => {
        const models = preview.models.find((entry) => entry.vendorCode === vendorCode)?.models ?? [];
        suggestionsRef.current[cacheKey] = models;
        setModelSuggestions({ ...suggestionsRef.current });
      })
      .catch(() => {
        suggestionsRef.current[cacheKey] = null;
        setModelSuggestions({ ...suggestionsRef.current });
      });
    return null;
  }, [groupType]);

  // 官方价目是价格 tab 的基准；只在弹窗打开时拉一次。
  useEffect(() => {
    let cancelled = false;
    setRatesLoading(true);
    void listOfficialPricingRates({ page: 1, pageSize: 200 })
      .then((catalog) => {
        if (!cancelled) setOfficialRates(catalog.items);
      })
      .catch((cause) => {
        if (!cancelled) setPriceError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
      })
      .finally(() => {
        if (!cancelled) setRatesLoading(false);
      });
    return () => { cancelled = true; };
  }, [t]);

  // 已有分组的价格只加载一次：创建分组保存后若价格保存失败，父层会把 modal
  // 切换成“刚创建的分组”，这里不能重新拉取，否则会把用户填好的草稿覆盖掉。
  const priceInitialized = useRef(false);
  useEffect(() => {
    if (priceInitialized.current) return;
    priceInitialized.current = true;
    if (!group?.id || copying) return undefined;
    let cancelled = false;
    setPriceLoading(true);
    void upstreamService.accountGroups.listPrices(group.id)
      .then((prices) => {
        if (!cancelled) setPriceDrafts(prices.map(groupPriceDraftFrom));
      })
      .catch((cause) => {
        if (!cancelled) setPriceError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
      })
      .finally(() => {
        if (!cancelled) setPriceLoading(false);
      });
    return () => { cancelled = true; };
  }, [copying, group?.id, t]);

  const changePriceDrafts = (next: GroupPriceDraft[]) => {
    setPriceDrafts(next);
    setPriceDirty(true);
  };

  // 黑白名单可选的 vendor 列表（含已配置但目录中已下线的 vendor）
  const availableVendors = useMemo(() => {
    const labels = new Map<string, string>();
    for (const resource of catalog?.resources.filter((entry) => entry.resourceType === 'vendor') ?? []) {
      if (resource.vendorCode) labels.set(resource.vendorCode, `${resource.displayName} (${resource.vendorCode})`);
    }
    for (const entry of [...modelBlacklist, ...modelWhitelist]) {
      if (entry.vendorCode && !labels.has(entry.vendorCode)) labels.set(entry.vendorCode, entry.vendorCode);
    }
    return [...labels.entries()].map(([vendorCode, label]) => ({ vendorCode, label }));
  }, [catalog, modelBlacklist, modelWhitelist]);

  return (
    <Modal title={group ? (copying ? t('admin.upstream.accountGroup.form.copyTitle') : t('admin.upstream.accountGroup.form.editTitle')) : t('admin.upstream.accountGroup.form.createTitle')} size="2xl" fillHeight maxHeightClass="max-h-[92vh]" busy={busy} submitLabel={group ? (copying ? t('admin.upstream.accountGroup.form.copyAction') : t('common.actions.saveChanges')) : t('admin.upstream.accountGroup.form.createAction')} onSubmit={onSubmit} onClose={onClose}>
      <div className="grid min-h-0 flex-1 lg:h-full lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="grid min-w-0 content-start gap-4 overflow-y-auto p-5 sm:grid-cols-2">
          {group && !copying ? <Field label={t('admin.upstream.accountGroup.form.groupCode')} required><input name="groupCode" className={inputClass} defaultValue={group.groupCode} disabled required /></Field> : null}
          <Field label={t('admin.upstream.accountGroup.form.groupName')} required><input name="groupName" className={inputClass} defaultValue={group ? (copying ? `${resolveGroupDisplayName(group, i18n.language)}${t('admin.upstream.accountGroup.form.copyNameSuffix')}` : resolveGroupDisplayName(group, i18n.language)) : ''} required /></Field>
          <Field label={t('admin.upstream.accountGroup.form.groupType')}><select name="groupType" className={selectClass} value={groupType} onChange={(event) => setGroupType(event.currentTarget.value)}><option value="mixed">{t('admin.upstream.accountGroup.groupType.mixed')}</option><option value="llm">{t('admin.upstream.accountGroup.groupType.llm')}</option><option value="image">{t('admin.upstream.accountGroup.groupType.image')}</option><option value="video">{t('admin.upstream.accountGroup.groupType.video')}</option><option value="audio">{t('admin.upstream.accountGroup.groupType.audio')}</option><option value="music">{t('admin.upstream.accountGroup.groupType.music')}</option><option value="other">{t('admin.upstream.accountGroup.groupType.other')}</option></select></Field>
          <Field label={t('admin.upstream.common.fields.environment')}><select name="environment" className={selectClass} defaultValue={group?.environment ?? 1}><option value="1">{t('admin.upstream.common.environment.production')}</option><option value="2">{t('admin.upstream.common.environment.sandbox')}</option></select></Field>
          <Field label={t('admin.upstream.accountGroup.form.routingStrategy')}><select name="routingStrategy" className={selectClass} defaultValue={group?.routingStrategy ?? 'least_cost'}><option value="weighted">{t('admin.upstream.accountGroup.strategy.weighted')}</option><option value="round_robin">{t('admin.upstream.accountGroup.strategy.roundRobin')}</option><option value="least_latency">{t('admin.upstream.accountGroup.strategy.leastLatency')}</option><option value="least_cost">{t('admin.upstream.accountGroup.strategy.leastCost')}</option><option value="quality_first">{t('admin.upstream.accountGroup.strategy.qualityFirst')}</option><option value="failover">{t('admin.upstream.accountGroup.strategy.failover')}</option></select></Field>
          <Field label={t('admin.upstream.accountGroup.form.fallbackMode')}><select name="fallbackMode" className={selectClass} defaultValue={group?.fallbackMode ?? 'cross_supplier'}><option value="none">{t('admin.upstream.accountGroup.fallback.none')}</option><option value="sequential">{t('admin.upstream.accountGroup.fallback.sequential')}</option><option value="same_supplier">{t('admin.upstream.accountGroup.fallback.sameSupplier')}</option><option value="cross_supplier">{t('admin.upstream.accountGroup.fallback.crossSupplier')}</option></select></Field>

          <Field label={t('admin.upstream.accountGroup.form.saleMultiplier')} required><input name="saleMultiplier" type="number" min="0" step="0.000001" className={inputClass} value={saleMultiplier} onChange={(event) => setSaleMultiplier(event.currentTarget.value)} required /></Field>
          <Field label={t('admin.upstream.common.fields.priority')}><input name="priority" type="number" min="0" className={inputClass} defaultValue={group?.priority ?? 100} /></Field>
          <Field label={t('admin.upstream.common.fields.status')}><select name="status" className={selectClass} defaultValue={group?.status ?? 1}><option value="1">{t('common.status.active')}</option><option value="0">{t('common.status.disabled')}</option></select></Field>
          <div className="sm:col-span-2"><Field label={t('admin.upstream.accountGroup.form.tags')}>
            <input type="hidden" name="tags" value={JSON.stringify(selectedTags)} />
            <TagMultiSelect
              tags={tagOptions}
              value={selectedTags}
              onChange={setSelectedTags}
              max={MAX_GROUP_TAGS}
            />
          </Field></div>
          <div className="sm:col-span-2"><Field label={t('admin.upstream.common.fields.description')}><textarea name="description" className={textAreaClass} defaultValue={group?.description ?? ''} /></Field></div>
        </div>
        <div className="flex min-h-0 min-w-0 flex-col border-t border-slate-200 lg:border-l lg:border-t-0 dark:border-white/10">
          <div className="shrink-0 border-b border-slate-200 px-5 pb-3 pt-4 dark:border-white/10">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t('admin.upstream.accountGroup.access.title')}</h3>
            <div role="tablist" aria-label={t('admin.upstream.accountGroup.access.title')} className="mt-3 flex w-full items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-white/5">
              {([
                { key: 'allowed' as const, label: t('admin.upstream.accountGroup.access.tabs.allowed'), count: modelWhitelist.reduce((sum, entry) => sum + entry.models.length, 0) },
                { key: 'forbidden' as const, label: t('admin.upstream.accountGroup.access.tabs.forbidden'), count: modelBlacklist.reduce((sum, entry) => sum + Math.max(entry.models.length, 1), 0) },
                { key: 'price' as const, label: t('admin.upstream.accountGroup.access.tabs.price'), count: priceDrafts.filter((draft) => draft.resourceType === 'model').length },
              ]).map((tab) => {
                const active = accessTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-semibold transition ${active ? 'bg-lobster-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`}
                    onClick={() => setAccessTab(tab.key)}
                  >
                    {tab.key === 'allowed' ? <Layers className="h-3.5 w-3.5" /> : tab.key === 'forbidden' ? <ShieldOff className="h-3.5 w-3.5" /> : <CircleDollarSign className="h-3.5 w-3.5" />}
                    {tab.label}
                    {tab.count > 0 ? <span className={`rounded-full px-1.5 py-px text-[10px] tabular-nums ${active ? 'bg-white/25 text-white' : 'bg-white/80 text-slate-500 dark:bg-white/10 dark:text-slate-400'}`}>{tab.count}</span> : null}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-5">
            {/* 支持范围不再单独提交：它由白名单派生（见 groupInput）。 */}
            <input type="hidden" name="modelBlacklist" value={JSON.stringify(normalizeModelList(modelBlacklist))} />
            <input type="hidden" name="modelWhitelist" value={JSON.stringify(normalizeModelList(modelWhitelist))} />
            <input type="hidden" name="groupPrices" value={JSON.stringify(priceDrafts.map(groupPriceDraftToInput))} />
            <input type="hidden" name="groupPricesDirty" value={priceDirty ? '1' : '0'} />
            <input type="hidden" name="billingPolicy" value={JSON.stringify(billingPolicy)} />
            <input
              type="hidden"
              name="billingSchedule"
              value={JSON.stringify({
                timeZone: billingPolicy.timeZone,
                peakWindows: billingPolicy.peakWindows,
                holidayDates: billingPolicy.holidayDates,
              })}
            />
            {submitError ? <InlineError message={submitError} /> : null}
            {accessTab === 'allowed' ? (
              <div role="tabpanel" className="grid gap-3.5">
                <ModelAccessListEditor
                  title={t('admin.upstream.accountGroup.whitelist.title')}
                  hint={t('admin.upstream.accountGroup.whitelist.hint')}
                  entries={modelWhitelist}
                  vendors={availableVendors}
                  danger={false}
                  keyPrefix="admin.upstream.accountGroup.whitelist"
                  onEntriesChange={setModelWhitelist}
                  t={t}
                  suggest={suggestModels}
                />
              </div>
            ) : accessTab === 'forbidden' ? (
              <div role="tabpanel" className="grid gap-3">
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{t('admin.upstream.accountGroup.access.tabs.forbiddenHint')}</p>
                <ModelAccessListEditor
                  title={t('admin.upstream.accountGroup.access.blacklistTitle')}
                  hint={t('admin.upstream.accountGroup.access.blacklistHint')}
                  entries={modelBlacklist}
                  vendors={availableVendors}
                  danger
                  keyPrefix="admin.upstream.accountGroup.access"
                  onEntriesChange={setModelBlacklist}
                  t={t}
                />
              </div>
            ) : (
              <div role="tabpanel" className="grid gap-3">
                <GroupPriceTab
                  entries={supportedModels}
                  vendors={supportedVendors}
                  officialRates={officialRates}
                  loading={ratesLoading || priceLoading}
                  loadError={priceError}
                  saleMultiplier={saleMultiplier}
                  policy={billingPolicy}
                  onPolicyChange={setBillingPolicy}
                  drafts={priceDrafts}
                  onDraftsChange={changePriceDrafts}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}

/** 列表行「模型范围」摘要：运行中（供应范围）与禁止（黑名单）两个口径。 */
function GroupModelScopeCell({ group }: { group: UpstreamAccountGroup }) {
  const { t } = useTranslation();
  const vendors = group.supportedVendors?.length ?? 0;
  const models = group.supportedModels?.reduce((sum, entry) => sum + entry.models.length, 0) ?? 0;
  const wholeVendors = group.supportedModels?.filter((entry) => entry.models.length === 0).length ?? 0;
  const forbidden = group.modelBlacklist?.reduce((sum, entry) => sum + Math.max(entry.models.length, 1), 0) ?? 0;
  const restricted = vendors > 0 || (group.supportedModels?.length ?? 0) > 0;
  return (
    <div
      className="grid gap-0.5 text-xs"
      title={restricted
        ? t('admin.upstream.accountGroup.modelScope.tooltipRestricted', { vendors, models, whole: wholeVendors, forbidden })
        : t('admin.upstream.accountGroup.modelScope.tooltipUnrestricted')}
    >
      <span className="text-slate-700 dark:text-slate-200">
        {restricted
          ? (models === 0 && wholeVendors > 0
            ? t('admin.upstream.accountGroup.modelScope.runningWhole', { vendors })
            : t('admin.upstream.accountGroup.modelScope.running', { vendors, models }))
          : t('admin.upstream.accountGroup.modelScope.unrestricted')}
      </span>
      <span className={forbidden > 0 ? 'text-rose-600 dark:text-rose-300' : 'text-slate-400'}>
        {forbidden > 0
          ? t('admin.upstream.accountGroup.modelScope.forbidden', { count: forbidden })
          : t('admin.upstream.accountGroup.modelScope.forbiddenNone')}
      </span>
    </div>
  );
}

function GroupTagsModal({ group, tags, onSaved, onClose }: { group: UpstreamAccountGroup; tags: AccountGroupTagOption[]; onSaved: (group: UpstreamAccountGroup) => void; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const [selectedTags, setSelectedTags] = useState<string[]>(group.tags ?? []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const updated = await upstreamService.accountGroups.update(group, {
        tags: selectedTags as UpdateUpstreamAccountGroupRequest['tags'],
      });
      onSaved(updated);
      onClose();
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={t('admin.upstream.accountGroup.tagsModal.title')}
      description={resolveGroupDisplayName(group, i18n.language)}
      busy={saving}
      submitLabel={t('common.actions.saveChanges')}
      onSubmit={save}
      onClose={onClose}
    >
      <div className="grid gap-3">
        <InlineError message={error} />
        <p className="text-xs text-slate-500 dark:text-slate-400">{t('admin.upstream.accountGroup.tagsModal.hint')}</p>
        <TagMultiSelect
          tags={tags}
          value={selectedTags}
          onChange={setSelectedTags}
          max={MAX_GROUP_TAGS}
        />
      </div>
    </Modal>
  );
}

function GroupModelBlacklistModal({ group, onSaved, onClose }: { group: UpstreamAccountGroup; onSaved: (group: UpstreamAccountGroup) => void; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  // 模型黑名单管理：配置 vendor + 对应模型黑名单（结构 {vendorCode, models}）
  const [entries, setEntries] = useState<UpstreamAccountGroupModelListEntry[]>(() => group.modelBlacklist ?? []);
  const [catalog, setCatalog] = useState<UpstreamResourceCatalogResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void upstreamService.fetchResourceCatalog()
      .then((value) => {
        if (!cancelled && value && Array.isArray(value.resources)) setCatalog(value);
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  // 可选的 vendor 列表（含已配置但目录中已下线的 vendor）
  const availableVendors = useMemo(() => {
    const labels = new Map<string, string>();
    for (const resource of catalog?.resources.filter((entry) => entry.resourceType === 'vendor') ?? []) {
      if (resource.vendorCode) labels.set(resource.vendorCode, `${resource.displayName} (${resource.vendorCode})`);
    }
    for (const entry of entries) {
      if (entry.vendorCode && !labels.has(entry.vendorCode)) labels.set(entry.vendorCode, entry.vendorCode);
    }
    return [...labels.entries()].map(([vendorCode, label]) => ({ vendorCode, label }));
  }, [catalog, entries]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const updated = await upstreamService.accountGroups.update(group, { modelBlacklist: normalizeModelList(entries) });
      onSaved(updated);
      onClose();
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={t('admin.upstream.accountGroup.modelBlacklist.title')}
      description={resolveGroupDisplayName(group, i18n.language)}
      busy={saving}
      submitLabel={t('admin.upstream.accountGroup.modelBlacklist.save')}
      onSubmit={save}
      onClose={onClose}
    >
      <div className="grid gap-3">
        <InlineError message={error} />
        <ModelAccessListEditor
          title={t('admin.upstream.accountGroup.access.blacklistTitle')}
          hint={t('admin.upstream.accountGroup.access.blacklistHint')}
          entries={entries}
          vendors={availableVendors}
          danger
          keyPrefix="admin.upstream.accountGroup.access"
          onEntriesChange={setEntries}
          t={t}
        />
      </div>
    </Modal>
  );
}

type AccountGroupInput = CreateUpstreamAccountGroupRequest & { billingPolicy?: BillingPolicy | null };

function groupInput(form: FormData, t: TranslationFunction): AccountGroupInput {
  const groupCode = optional(form, 'groupCode');
  return {
    ...(groupCode ? { groupCode } : {}),
    groupName: required(form, 'groupName', t('admin.upstream.accountGroup.form.groupName'), t),
    groupType: required(form, 'groupType', t('admin.upstream.accountGroup.form.groupType'), t) as CreateUpstreamAccountGroupRequest['groupType'],
    environment: numeric(form, 'environment', 1),
    routingStrategy: required(form, 'routingStrategy', t('admin.upstream.accountGroup.form.routingStrategy'), t) as CreateUpstreamAccountGroupRequest['routingStrategy'],
    fallbackMode: required(form, 'fallbackMode', t('admin.upstream.accountGroup.form.fallbackMode'), t) as CreateUpstreamAccountGroupRequest['fallbackMode'],

    saleMultiplier: required(form, 'saleMultiplier', t('admin.upstream.accountGroup.form.saleMultiplier'), t),
    priority: numeric(form, 'priority', 100),
    status: numeric(form, 'status', 1),
    description: optional(form, 'description'),
    tags: parseTags(form),
    // 白名单是唯一的「允许清单」来源：支持范围由它派生，保证两个字段永远一致。
    // 没有白名单条目 = 不限制（空数组），不把「未配置」错误地表达成「一个都不允许」。
    supportedVendors: deriveSupportedVendors(form),
    supportedModels: parseModelEntries(form, 'modelWhitelist'),
    modelBlacklist: parseModelEntries(form, 'modelBlacklist'),
    modelWhitelist: parseModelEntries(form, 'modelWhitelist'),
    billingPolicy: parseBillingPolicy(form),
    // 结构化时段：时区/窗口/节假日是受约束的列，与倍率（billingPolicy）分开提交。
    // 两者同源，但只有这一份参与计费时刻判定，避免两份数据各存一半。
    billingSchedule: parseBillingSchedule(form) ?? undefined,
  };
}

/**
 * 从隐藏字段读取结构化时段。
 *
 * 未配置时区且没有窗口/节假日时返回 `null`（即“清空”），后端会把三列写回
 * 默认值；这与“字段缺省 = 保持原值”的更新语义一致：本表单始终完整回显当前
 * 策略，所以这里总能给出确定值。
 */
function parseBillingSchedule(form: FormData): CreateUpstreamAccountGroupRequest['billingSchedule'] | null {
  const raw = String(form.get('billingSchedule') ?? '').trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const schedule = parsed as {
      timeZone?: unknown;
      peakWindows?: unknown;
      holidayDates?: unknown;
    };
    const timeZone = typeof schedule.timeZone === 'string' ? schedule.timeZone.trim() : '';
    const peakWindows = Array.isArray(schedule.peakWindows)
      ? schedule.peakWindows.filter((window): window is NonNullable<CreateUpstreamAccountGroupRequest['billingSchedule']>['peakWindows'][number] =>
        Boolean(window)
        && typeof window === 'object'
        && Array.isArray((window as { daysOfWeek?: unknown }).daysOfWeek)
        && typeof (window as { startTime?: unknown }).startTime === 'string'
        && typeof (window as { endTime?: unknown }).endTime === 'string')
      : [];
    const holidayDates = Array.isArray(schedule.holidayDates)
      ? schedule.holidayDates.filter((date): date is string => typeof date === 'string')
      : [];
    if (!timeZone && peakWindows.length === 0 && holidayDates.length === 0) return null;
    return { timeZone, peakWindows, holidayDates };
  } catch {
    return null;
  }
}

/** 从白名单派生支持范围的 vendor 集合（去重、保序）。 */
function deriveSupportedVendors(form: FormData): string[] {
  const whitelist = parseModelEntries(form, 'modelWhitelist') ?? [];
  return [...new Set(whitelist.map((entry) => entry.vendorCode.trim()).filter(Boolean))];
}

/** 峰谷策略来自隐藏字段；解析失败按未配置处理，由后端拒绝非法结构。 */
function parseBillingPolicy(form: FormData): BillingPolicy | null {
  const raw = String(form.get('billingPolicy') ?? '').trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return normalizeBillingPolicy(parsed as BillingPolicy);
  } catch {
    return null;
  }
}

function parseModelEntries(form: FormData, key: string): CreateUpstreamAccountGroupRequest['modelBlacklist'] {
  const raw = String(form.get(key) ?? '[]').trim();
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return null;
    return parsed.filter((item): item is { vendorCode: string; models: string[] } =>
      item !== null && typeof item === 'object'
      && typeof (item as { vendorCode?: unknown }).vendorCode === 'string'
      && Array.isArray((item as { models?: unknown }).models));
  } catch {
    return null;
  }
}

function parseTags(form: FormData): CreateUpstreamAccountGroupRequest['tags'] {
  const raw = String(form.get('tags') ?? '[]').trim();
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') as CreateUpstreamAccountGroupRequest['tags'] : null;
  } catch {
    return null;
  }
}

function labelStrategy(value: UpstreamAccountGroup['routingStrategy'], t: TranslationFunction): string {
  const keys: Record<UpstreamAccountGroup['routingStrategy'], string> = {
    weighted: 'admin.upstream.accountGroup.strategy.weighted',
    round_robin: 'admin.upstream.accountGroup.strategy.roundRobin',
    least_latency: 'admin.upstream.accountGroup.strategy.leastLatency',
    least_cost: 'admin.upstream.accountGroup.strategy.leastCost',
    quality_first: 'admin.upstream.accountGroup.strategy.qualityFirst',
    failover: 'admin.upstream.accountGroup.strategy.failover',
  };
  return t(keys[value]);
}

function labelFallback(value: UpstreamAccountGroup['fallbackMode'], t: TranslationFunction): string {
  const keys: Record<UpstreamAccountGroup['fallbackMode'], string> = {
    none: 'admin.upstream.accountGroup.fallback.none',
    sequential: 'admin.upstream.accountGroup.fallback.sequential',
    same_supplier: 'admin.upstream.accountGroup.fallback.sameSupplier',
    cross_supplier: 'admin.upstream.accountGroup.fallback.crossSupplier',
  };
  return t(keys[value]);
}

function required(form: FormData, key: string, field: string, t: TranslationFunction): string {
  const value = String(form.get(key) ?? '').trim();
  if (!value) throw new Error(t('admin.upstream.common.validation.required', { field }));
  return value;
}

function optional(form: FormData, key: string): string | null {
  return String(form.get(key) ?? '').trim() || null;
}

function numeric(form: FormData, key: string, fallback: number, field?: string, t?: TranslationFunction): number {
  const raw = String(form.get(key) ?? '').trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new Error(t && field ? t('admin.upstream.common.validation.numeric', { field }) : key);
  return value;
}
