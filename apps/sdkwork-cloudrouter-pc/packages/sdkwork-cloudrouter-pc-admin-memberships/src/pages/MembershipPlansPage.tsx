import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowUpRight, BriefcaseBusiness, Check, Crown, Eye, EyeOff, Globe2, Layers3,
  Loader2, Pencil, Plus, RefreshCw, Search, ShieldCheck, ShoppingBag, SlidersHorizontal,
  Sparkles, UserRound, X, type LucideIcon,
} from 'lucide-react';
import { BottomPagination, BusinessStatePanel, resolveProblemMessage } from '@sdkwork/cloudroutes-pc-commons';
import { MembershipCategoryBadge } from '../components/MembershipCategoryBadge';
import { MembershipDrawer } from '../components/MembershipDrawer';
import { MembershipEmptyState } from '../components/MembershipEmptyState';
import { MembershipFormActions } from '../components/MembershipFormControls';
import { MembershipPurchaseModelBadge } from '../components/MembershipPurchaseModelBadge';
import { MembershipStatusBadge } from '../components/MembershipStatusBadge';
import { MembershipVisibilitySwitch } from '../components/MembershipVisibilitySwitch';
import { confirmMembershipAction, hasNextMembershipPage, membershipPageLabel } from '../components/MembershipPageControls';
import { MembershipPlanDrawerForm } from '../forms/MembershipPlanDrawerForm';
import {
  createMembershipAdminPlan, disableMembershipAdminPlan, fetchMembershipAdminPlans, updateMembershipAdminPlan,
  type MembershipsAdminAudience, type MembershipsAdminPlanItem, type MembershipsAdminPlanMutationInput,
  type MembershipsAdminPageInfo,
} from '../membershipsService';
import { formatMembershipDateTime } from '../membershipFormat';
import {
  classifyPurchaseModel, filterPlans, groupPlansByAudience,
  type MembershipsAdminAudienceFilter,
} from '../planTaxonomy';
import { membershipPlanWorkspaceMessages as workspaceMessages } from '../i18n/planWorkspace';
import '../membership-plans.css';

const AUDIENCES: readonly MembershipsAdminAudience[] = ['personal', 'team', 'angel', 'board'];
const AUDIENCE_ICON: Record<MembershipsAdminAudience, LucideIcon> = {
  personal: UserRound, team: BriefcaseBusiness, angel: Sparkles, board: Crown,
};
const FAMILY_OPTIONS = ['all', 'token', 'community', 'investment'] as const;
const STATUS_OPTIONS = ['all', 'active', 'inactive', 'disabled'] as const;
const PAGE_SIZES = [20, 50, 100];

export function MembershipPlansPage() {
  const { t, i18n } = useTranslation();
  const displayLocale = i18n.resolvedLanguage ?? i18n.language ?? 'zh-CN';
  const [plans, setPlans] = useState<MembershipsAdminPlanItem[]>([]);
  const [editingPlan, setEditingPlan] = useState<MembershipsAdminPlanItem | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageInfo, setPageInfo] = useState<MembershipsAdminPageInfo | null>(null);
  const [audience, setAudience] = useState<MembershipsAdminAudienceFilter>('all');
  const [family, setFamily] = useState<string>('all');
  const [status, setStatus] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [pageSize, setPageSize] = useState(20);
  const requestId = useRef(0);
  const reads = useRef(new Map<string, MembershipsAdminPlanItem[]>());
  const toggles = useRef(new Map<string, Promise<void>>());
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);
  const copy = displayLocale === 'zh-CN' ? workspaceMessages['zh-CN'] : workspaceMessages['en-US'];
  const label = (key: string, fallback: string, values?: Record<string, unknown>) => {
    if (key in copy) {
      const template: string = copy[key as keyof typeof copy];
      return template.replace(/\{\{(\w+)\}\}/g, (_m, name: string) => String(values?.[name] ?? ''));
    }
    return String(t(key, { defaultValue: fallback, ...values }));
  };

  const load = useCallback(async (options: { background?: boolean } = {}) => {
    const id = ++requestId.current;
    const empty = audience === 'all';
    if (options.background) setRefreshing(true); else setLoading(true);
    setError(null);
    try {
      // Read the whole management catalog only for navigation aggregates. No `visibleOnStorefront`
      // list filter is used here: closed display must never hide the plan from operators.
      const [first, base] = await Promise.all([
        empty ? Promise.resolve(null) : fetchMembershipAdminPlans({ page, pageSize, audience }),
        empty ? fetchMembershipAdminPlans({ pageSize: 200 }) : Promise.resolve(null),
      ]);
      // `first` is the audience slice; `base` is the full catalog.  Keep both
      // independent so the all-audiences view always uses the catalog result.
      const allPlans = empty ? base?.items ?? [] : first?.items ?? [];
      if (id !== requestId.current) return;
      reads.current = new Map(reads.current);
      if (empty) {
        reads.current.set('all', allPlans);
        setPlans(allPlans); setPageInfo(first?.pageInfo ?? null);
      } else {
        const filtered = base?.items ?? [];
        const source = filtered;
        const pages = Math.max(1, Math.ceil(source.length / pageSize));
        if (page > pages) { setPage(pages); return; }
        const paged = source.slice((page - 1) * pageSize, page * pageSize);
        setPlans(paged); setPageInfo({ mode: 'offset', page, pageSize, totalItems: String(source.length), totalPages: pages, hasMore: page < pages });
      }
      AUDIENCES.forEach(a => {
        const current = reads.current.get(a) ?? [];
        const merged = new Map(current.map(p => [p.id, p]));
        allPlans.filter(p => p.audience === a).forEach(p => merged.set(p.id, p));
        reads.current.set(a, [...merged.values()]);
      });
    } catch (loadError) {
      if (id === requestId.current) setError(resolveProblemMessage(loadError, t, label('admin.commerce.memberships.plans.error', '套餐加载失败，请重试')));
    } finally { if (id === requestId.current) { setLoading(false); setRefreshing(false); } }
  }, [audience, page, pageSize, t]);

  useEffect(() => { void load(); return () => { requestId.current += 1; }; }, [load]);
  // A save can change a live row while the operator is looking at another slice.
  const refreshAfterToggle = useCallback(async (plan: MembershipsAdminPlanItem, next: boolean) => {
    const replace = (list: MembershipsAdminPlanItem[]) => list.map(item => item.id === plan.id ? { ...item, visibleOnStorefront: next } : item);
    setPlans(replace); reads.current.forEach((list, key) => reads.current.set(key, replace(list)));
    if (editingPlan?.id === plan.id) setEditingPlan({ ...editingPlan, visibleOnStorefront: next });
  }, [editingPlan]);
  const handleToggle = async (plan: MembershipsAdminPlanItem, next: boolean) => {
    if (toggles.current.has(plan.id)) return;
    setPendingId(plan.id); setError(null); setNotice(null);
    const run = (async () => {
      try {
        const saved = await updateMembershipAdminPlan(plan.id, {
          category: plan.category, audience: plan.audience, code: plan.planNo, name: plan.name,
          rank: plan.rank, status: plan.status as 'active' | 'inactive' | 'disabled', giftQuota: plan.giftQuota,
          benefits: plan.benefits, qualifications: plan.qualifications, visibleOnStorefront: next,
        });
        if (mounted.current) {
          await refreshAfterToggle(saved, saved.visibleOnStorefront);
          setNotice(label('admin.commerce.memberships.plans.visibility.saved', '展示已更新：{{name}}', { name: plan.name }));
        }
      } catch (cause) {
        if (mounted.current) {
          setError(resolveProblemMessage(cause, t, label('admin.commerce.memberships.plans.visibility.error', '展示状态保存失败，请重试')));
          await load({ background: true });
        }
      } finally { toggles.current.delete(plan.id); if (mounted.current) setPendingId(null); }
    })();
    toggles.current.set(plan.id, run);
    await run;
  };

  const resetFilters = () => { setAudience('all'); setFamily('all'); setStatus('all'); setQuery(''); setPage(1); };
  const selectAudience = (next: MembershipsAdminAudienceFilter) => { setAudience(next); setPage(1); };
  const searchText = query.trim().toLocaleLowerCase();
  const scoped = plans.filter(p => (family === 'all' || p.category === family) && (status === 'all' || p.status === status) && (!searchText || `${p.name} ${p.planNo} ${p.levelCode} ${p.rank}`.toLocaleLowerCase().includes(searchText)));
  const filtered = useMemo(() => filterPlans(scoped, { audience, purchaseModel: 'all', category: family }).filter(p => !searchText || `${p.name} ${p.planNo} ${p.levelCode} ${p.rank}`.toLocaleLowerCase().includes(searchText)), [scoped, audience, family, searchText]);
  const groups = useMemo(() => audience === 'all' ? groupPlansByAudience(filtered) : [{ audience, plans: [...filtered].sort((a,b) => a.rank - b.rank) }], [filtered, audience]);
  const market = scoped.filter(p => p.status === 'active' && p.packageCount > 0);
  const shown = market.filter(p => p.visibleOnStorefront).length;
  const activeFilters = audience !== 'all' || family !== 'all' || status !== 'all' || searchText.length > 0;
  const audienceCounts = (a: MembershipsAdminAudience) => reads.current.get(a)?.length ?? (audience === a ? plans.length : 0);
  const hasVisible = (a: MembershipsAdminAudience) => (reads.current.get(a) ?? (audience === a ? plans : [])).some(p => p.visibleOnStorefront);
  const openCreate = (defaultAudience?: MembershipsAdminAudience) => { setEditingPlan(null); if (defaultAudience) setAudience(defaultAudience); setDrawerOpen(true); };
  const savePlan = async (input: MembershipsAdminPlanMutationInput) => {
    setSaving(true);
    try {
      if (editingPlan) await updateMembershipAdminPlan(editingPlan.id, input); else await createMembershipAdminPlan(input);
      setDrawerOpen(false); setEditingPlan(null); setNotice(null);
      // refresh from owned reload after changes; never infer persisted state optimistically.
      await load({ background: true });
    } finally { setSaving(false); }
  };
  const stopSelling = async (plan: MembershipsAdminPlanItem) => {
    if (!confirmMembershipAction(label('admin.commerce.memberships.plans.disableConfirm', '停止售卖「{{name}}」？已有订阅权益不受影响。', { name: plan.name }))) return;
    setPendingId(plan.id);
    try { await disableMembershipAdminPlan(plan.id); await load({ background: true }); }
    catch (cause) { setError(resolveProblemMessage(cause, t, label('admin.commerce.memberships.plans.disableError', '停售失败，请重试'))); }
    finally { setPendingId(null); }
  };
  if (loading && plans.length === 0) return <BusinessStatePanel kind="loading" title={label('admin.commerce.memberships.plans.loading', '正在加载会员方案')} className="min-h-48" />;
  if (error && plans.length === 0) return <BusinessStatePanel kind="error" title={label('admin.commerce.memberships.error', '会员数据加载失败')} description={error} onRetry={() => void load()} className="min-h-48" />;

  return <div className="membership-plans-workbench flex min-h-0 flex-1 flex-col overflow-y-auto text-slate-900 dark:text-slate-100" data-membership-workbench>
    <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5 p-4 sm:p-6 lg:px-8 lg:py-7">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-600 dark:text-indigo-300"><span className="inline-block h-1.5 w-1.5 rounded-full bg-indigo-500" />{label('admin.commerce.memberships.plans.eyebrow', '会员商业化 · 产品目录')}</div>
          <h1 className="text-2xl font-semibold tracking-tight">{label('admin.commerce.memberships.plans.title', '套餐与会员')}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">{label('admin.commerce.memberships.plans.description', '会员方案定义等级、权益与授予的资格。个人与企业方案售卖算力会员，天使方案售卖天使投资人出资资格，购买方式由其下的套餐决定。')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" disabled={refreshing} onClick={() => void load({ background: true })} className="mp-button" aria-label={label('common.actions.reload', '刷新')}>{refreshing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}<span className="hidden sm:inline">{label('common.actions.reload', '刷新')}</span></button>
          <button type="button" onClick={() => openCreate()} className="mp-button mp-primary"><Plus className="h-4 w-4" />{label('admin.commerce.memberships.plans.add', '新建方案')}</button>
        </div>
      </header>
      <section aria-label={label('admin.commerce.memberships.plans.audienceDirectory', '会员类型')} className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {AUDIENCES.map(type => { const Icon = AUDIENCE_ICON[type]; const selected = audience === type; const open = hasVisible(type); return <button key={type} type="button" aria-pressed={selected} onClick={() => selectAudience(selected ? 'all' : type)} className={`mp-audience group ${selected ? 'mp-audience-selected' : ''}`}>
          <span className="flex w-full items-center gap-3"><span className="mp-icon-tile"><Icon className="h-[18px] w-[18px]" /></span><span className="min-w-0 flex-1 text-left"><span className="block text-sm font-semibold">{label(`admin.commerce.memberships.audience.${type}`, type)}</span><span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">{label(`admin.commerce.memberships.plans.audienceCaption.${type}`, type)}</span></span><span className="self-start text-2xl font-medium tabular-nums tracking-tight">{audienceCounts(type)}<span className="ml-0.5 text-xs font-normal text-slate-400">{label('admin.commerce.memberships.plans.unit', '项')}</span></span></span>
          <span className="mt-3 flex w-full items-center justify-between border-t border-slate-100 pt-2.5 text-xs dark:border-white/10">{open ? <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />{label('admin.commerce.memberships.plans.audienceHint.open', '已有方案开启前台展示')}</span> : <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400"><EyeOff className="h-3 w-3" />{label('admin.commerce.memberships.plans.audienceHint.hidden', '当前不对前台展示')}</span>}{selected ? <ArrowUpRight className="h-3.5 w-3.5 text-indigo-500" /> : null}</span>
        </button>; })}
      </section>
      <section aria-label={label('admin.commerce.memberships.plans.overview', '当前范围概览')} className="mp-insight">
        <div className="flex items-start gap-3"><span className="mp-insight-icon"><Globe2 className="h-5 w-5" /></span><div><p className="text-sm font-semibold">{label('admin.commerce.memberships.plans.overview.title', '对前台开放')}</p><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{label('admin.commerce.memberships.plans.overview.hint', '当前范围的独立展示策略，变化即时生效。')}</p></div></div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-300"><span>{label('admin.commerce.memberships.plans.overview.market', '在售方案')} <strong className="ml-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{market.length}</strong></span><span className="mp-divider" /><span className="inline-flex items-center gap-1.5"><Eye className="h-3.5 w-3.5 text-indigo-500" />{label('admin.commerce.memberships.plans.overview.visible', '发布至前台')} <strong className="text-lg font-semibold tabular-nums text-indigo-600 dark:text-indigo-300">{shown}</strong></span><span className="mp-divider" /><span className="inline-flex items-center gap-1.5"><EyeOff className="h-3.5 w-3.5 text-slate-400" />{label('admin.commerce.memberships.plans.overview.withheld', '暂不展示')} <strong className="text-lg font-semibold tabular-nums text-slate-700 dark:text-slate-200">{market.length - shown}</strong></span></div>
        <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"><ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" /><span>{label('admin.commerce.memberships.plans.overview.entitlements', '不影响已有权益与售卖状态')}</span></div>
      </section>
      {audience !== 'all' ? <div className="mp-callout"><div className="flex items-center gap-2"><EyeOff className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" /><p className="text-sm"><strong>{label('admin.commerce.memberships.plans.visibility.title', '仅控制前台是否展示')}</strong><span className="ml-1.5 text-slate-600 dark:text-slate-300">{label('admin.commerce.memberships.plans.visibility.hint', '隐藏方案后，前台对应套餐及购买入口不再展示；存量会员、历史订单和计费不受影响。')}</span></p></div>{audience === 'angel' || audience === 'board' ? <p className="mt-2 pl-6 text-xs text-slate-500 dark:text-slate-400">{label('admin.commerce.memberships.plans.visibility.programHint', '「资格会员设置」中的总开关仍需开启，才能对前台展示。')}</p> : null}</div> : null}
      <section className="mp-toolbar" aria-label={label('admin.commerce.memberships.plans.filterLabel', '筛选方案')}>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <label className="mp-search"><Search className="h-4 w-4 shrink-0 text-slate-400" /><input type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} aria-label={label('admin.commerce.memberships.plans.search', '搜索方案名称、编码或等级')} placeholder={label('admin.commerce.memberships.plans.search', '搜索方案名称、编码或等级')} />{query ? <button type="button" aria-label={label('admin.commerce.memberships.plans.clearSearch', '清除搜索')} onClick={() => setQuery('')}><X className="h-3.5 w-3.5" /></button> : null}</label>
          <label className="mp-select"><span>{label('admin.commerce.memberships.plans.filter.family', '方案体系')}</span><select aria-label={label('admin.commerce.memberships.plans.filter.family', '方案体系')} value={family} onChange={event => { setFamily(event.target.value); setPage(1); }}>{FAMILY_OPTIONS.map(value => <option key={value} value={value}>{label(`admin.commerce.memberships.category.${value}`, value)}</option>)}</select></label>
          <label className="mp-select"><span>{label('admin.commerce.memberships.plans.filter.status', '状态')}</span><select aria-label={label('admin.commerce.memberships.plans.filter.status', '状态')} value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}>{STATUS_OPTIONS.map(value => <option key={value} value={value}>{label(value === 'all' ? 'admin.commerce.memberships.planStatusFilter.all' : `admin.commerce.memberships.status.${value}`, value)}</option>)}</select></label>
          {activeFilters ? <button type="button" className="mp-reset" onClick={resetFilters}><SlidersHorizontal className="h-3.5 w-3.5" />{label('admin.commerce.memberships.plans.filter.reset', '重置筛选')}</button> : null}
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">{label('admin.commerce.memberships.plans.filter.resultCount', '当前范围 {{count}} 个方案', { count: filtered.length })}<span className="inline-block h-3 w-px bg-slate-300 dark:bg-slate-600" /><span className="text-slate-400">{label('admin.commerce.memberships.plans.hiddenAlsoListed', '含未展示方案')}</span></span>
      </section>
      {error ? <div role="alert" className="mp-alert-error"><span>{error}</span><button type="button" aria-label={label('common.actions.close', '关闭')} onClick={() => setError(null)}><X className="h-4 w-4" /></button></div> : null}
      {notice ? <div role="status" aria-live="polite" className="mp-alert-success"><Check className="h-4 w-4" /><span>{notice}</span><button type="button" aria-label={label('common.actions.close', '关闭')} onClick={() => setNotice(null)}><X className="h-4 w-4" /></button></div> : null}
      {groups.length === 0 ? <MembershipEmptyState title={activeFilters ? label('admin.commerce.memberships.plans.emptyFiltered', '暂无匹配的方案') : label('admin.commerce.memberships.plans.empty', '暂无会员方案')} /> : groups.map(group => {
        const Icon = AUDIENCE_ICON[group.audience];
        return <section key={group.audience} className="mp-catalog" data-membership-plan-group={group.audience}>
          <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200/80 px-4 py-4 dark:border-white/10 sm:px-5">
            <span className="mp-icon-tile"><Icon className="h-[18px] w-[18px]" /></span><h2 className="text-base font-semibold">{label(`admin.commerce.memberships.audience.${group.audience}`, group.audience)}</h2><span className="mp-count-badge">{label('admin.commerce.memberships.plans.groupCount', '{{count}} 个方案', { count: group.plans.length })}</span>
            <button type="button" onClick={() => openCreate(group.audience)} className="mp-ghost"><Plus className="h-3.5 w-3.5" />{label('admin.commerce.memberships.plans.addAudience', '新建{{audience}}方案', { audience: label(`admin.commerce.memberships.audience.${group.audience}`, group.audience) })}</button>
          </div>
          <div className="overflow-x-auto"><table className="w-full min-w-[1010px] border-collapse text-left text-sm">
            <thead className="mp-table-head"><tr><th className="w-[27%]">{label('admin.commerce.memberships.plans.table.plan', '方案')}</th><th>{label('admin.commerce.memberships.plans.table.positioning', '产品定位')}</th><th>{label('admin.commerce.memberships.plans.table.coverage', '售卖覆盖')}</th><th>{label('admin.commerce.memberships.plans.table.entitlements', '会员权益')}</th><th className="w-40">{label('admin.commerce.memberships.plans.visibility.column', '前台展示')}</th><th>{label('admin.commerce.memberships.plans.table.status', '状态')}</th><th className="text-right">{label('common.actions.actions', '操作')}</th></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[.06]">{group.plans.map(plan => {
              const model = classifyPurchaseModel(plan.billingCycles);
              const busy = pendingId === plan.id;
              const visible = plan.visibleOnStorefront;
              return <tr key={plan.id} className={`group ${!visible ? 'mp-row-muted' : ''} ${busy ? 'transition-colors' : ''}`} data-plan-row={plan.id} data-plan-visible={visible}>
                <td className="px-5 py-4"><button type="button" onClick={() => { setEditingPlan(plan); setDrawerOpen(true); }} className="inline-flex items-center gap-2 font-semibold text-slate-900 hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-white dark:hover:text-indigo-300">{plan.name}<Pencil className="h-3 w-3 opacity-0 group-hover:opacity-50 group-focus-within:opacity-60" aria-hidden="true" /></button><div className="mt-1.5 flex items-center gap-1.5"><span className="mp-level">Lv.{plan.rank}</span><span className="font-mono text-[11px] text-slate-400">{plan.levelCode || plan.planNo}</span></div></td>
                <td className="px-2 py-4"><MembershipCategoryBadge category={plan.category} /><div className="mt-1.5 text-xs text-slate-500">{label(`admin.commerce.memberships.plans.role.${plan.category}`, '算力权益')}</div></td>
                <td className="px-2 py-4"><MembershipPurchaseModelBadge billingCycles={plan.billingCycles} /><div className="mt-1.5 text-xs text-slate-500">{model === 'unlisted' ? label('admin.commerce.memberships.plans.coverage.none', '暂无在售套餐') : label('admin.commerce.memberships.plans.coverage.packages', '{{count}} 个套餐', { count: plan.packageCount })}</div></td>
                <td className="px-2 py-4 whitespace-nowrap"><span className="tabular-nums">{plan.benefitCount}<span className="ml-1 text-xs text-slate-500">{label('admin.commerce.memberships.plans.entitlements.count', '项权益')}</span></span>{plan.giftQuota > 0 ? <div className="mt-1.5 text-xs text-slate-500">{label('admin.commerce.memberships.plans.entitlements.gift', '赠 {{quota}}', { quota: plan.giftQuota.toLocaleString(displayLocale) })}</div> : plan.qualifications.length > 0 ? <div className="mt-1.5 text-xs text-slate-500">{label('admin.commerce.memberships.plans.entitlements.qualifications', '{{count}} 项资格', { count: plan.qualifications.length })}</div> : null}</td>
                <td className="px-2 py-4"><div className="flex items-center gap-2.5"><MembershipVisibilitySwitch label={label('admin.commerce.memberships.plans.visibility.toggle', '前台展示 · {{name}}', { name: plan.name })} visible={visible} busy={busy} onToggle={next => void handleToggle(plan, next)} /><span className={`text-xs font-medium ${visible ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-500 dark:text-slate-400'}`}>{visible ? label('admin.commerce.memberships.plans.visibility.on', '展示中') : label('admin.commerce.memberships.plans.visibility.off', '已隐藏')}</span></div><span className="mt-1.5 block text-[11px] text-slate-400">{plan.status !== 'active' ? label('admin.commerce.memberships.plans.visibility.nonActive', '方案未启用，前台不展示') : plan.packageCount === 0 ? label('admin.commerce.memberships.plans.visibility.soldOut', '暂无在售套餐，前台不展示') : visible ? label('admin.commerce.memberships.plans.visibility.entitlementSaved', '已有权益继续有效') : label('admin.commerce.memberships.plans.visibility.onlyHidden', '仅隐藏展示')}</span></td>
                <td className="px-2 py-4"><MembershipStatusBadge status={plan.status} /><div className="mt-1.5 whitespace-nowrap text-[11px] text-slate-400">{label('admin.commerce.memberships.plans.updated', '更新于 {{date}}', { date: formatMembershipDateTime(plan.updatedAt, displayLocale) })}</div></td>
                <td className="px-5 py-4 text-right"><div className="inline-flex items-center justify-end gap-0.5"><button aria-label={label('admin.commerce.memberships.plans.visibility.edit', '编辑方案 · {{name}}', { name: plan.name })} type="button" title={label('admin.commerce.memberships.plans.visibility.edit', '编辑方案 · {{name}}', { name: plan.name })} onClick={() => { setEditingPlan(plan); setDrawerOpen(true); }} className="mp-row-action"><Layers3 className="h-4 w-4" /></button>{plan.status !== 'disabled' ? <button aria-label={label('admin.commerce.memberships.plans.visibility.stop', '停售 · {{name}}', { name: plan.name })} title={label('admin.commerce.memberships.plans.disable', '停止售卖')} type="button" disabled={busy} onClick={() => void stopSelling(plan)} className="mp-row-action hover:text-rose-600"><ShoppingBag className="h-4 w-4" /></button> : null}</div></td>
              </tr>;
            })}</tbody>
          </table></div>
          {!['angel', 'board'].includes(group.audience) ? <div className="flex items-center gap-2 border-t border-slate-200/70 px-5 py-3 text-xs text-slate-400 dark:border-white/10"><ShieldCheck className="h-3.5 w-3.5" />{label(`admin.commerce.memberships.plans.delivery.${group.audience}`, group.audience === 'team' ? '按组织席位交付；调整展示策略不改变已购买坐席。' : '仅调整展示与浏览，不改变积分配额或已有会员有效期。')}</div> : null}
        </section>;
      })}
      <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-xs text-slate-400">{label('admin.commerce.memberships.plans.footer', '等级与权益一次配置，前台展示灵活可控。')}</span>{pageInfo?.totalItems && Number(pageInfo.totalItems) > pageSize ? <BottomPagination disabled={loading || refreshing} hasNextPage={hasNextMembershipPage(pageInfo, page, plans.length, pageSize)} itemCount={visibleCount(plans, query.trim().toLocaleLowerCase())} nextLabel={label('common.pagination.next', '下一页')} onNextPage={() => setPage(p => Math.max(1, Math.min(Number(pageInfo.totalPages ?? p + 1), p + 1)))} onPageSizeChange={next => { setPageSize(next); setPage(1); }} onPreviousPage={() => setPage(p => Math.max(1, p - 1))} page={page} pageLabel={membershipPageLabel(t, page, pageInfo)} pageSize={pageSize} pageSizeLabel={label('common.pagination.rows', '每页')} pageSizeOptions={PAGE_SIZES} previousLabel={label('common.pagination.previous', '上一页')} showingLabel={label('common.pagination.showing', '显示')} /> : null}</div>
    </div>
    <MembershipDrawer title={editingPlan ? label('admin.commerce.memberships.plans.editTitle', '编辑会员方案') : label('admin.commerce.memberships.plans.addTitle', '新建会员方案')} description={label('admin.commerce.memberships.plans.formDescription', '受众决定谁能购买，套餐决定如何计费。')} isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} footer={<MembershipFormActions submitLabel={editingPlan ? label('admin.commerce.memberships.plans.form.updateSubmit', '保存方案') : label('admin.commerce.memberships.plans.form.submit', '创建方案')} isSaving={saving} submitFormId="membership-plan-form" onCancel={() => setDrawerOpen(false)} />}>
      <MembershipPlanDrawerForm mode={editingPlan ? 'edit' : 'create'} initialValue={editingPlan} defaultAudience={audience === 'all' ? 'personal' : audience} onSubmit={savePlan} />
    </MembershipDrawer>
  </div>;
}

function visibleCount(plans: MembershipsAdminPlanItem[], q: string): number {
  return plans.filter(p => !q || `${p.name} ${p.planNo} ${p.levelCode} ${p.rank}`.toLocaleLowerCase().includes(q)).length;
}
