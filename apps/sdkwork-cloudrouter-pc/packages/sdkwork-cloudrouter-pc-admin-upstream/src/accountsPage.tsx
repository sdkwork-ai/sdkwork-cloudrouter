import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { CheckCircle2, ChevronRight, Eye, EyeOff, Layers3, Plus, RefreshCw, RotateCcw, Search, SlidersHorizontal, Trash2, X, XCircle } from 'lucide-react';
import { SdkworkSearchableSelect } from '@sdkwork/appbase-pc-react';
import { AdminTableShell, BottomPagination, ConfirmDialog } from '@sdkwork/cloudroutes-pc-commons';
import { formatDecimalDisplay } from '@sdkwork/cloudroutes-pc-commons/runtime';
import { useTranslation } from 'react-i18next';
import type {
  CreateUpstreamAccountRequest,
  LlmProtocolConfig,
  UpstreamAccount,
  UpstreamAccountCredential,
  UpstreamAccountGroup,
  UpstreamAccountVerification,
  UpstreamResourceCatalogResponse,
  UpstreamResourceEntitlementInput,
  UpstreamSupplier,
  UpstreamSupplierAuthMethod,
  UpstreamSupplierAuthMethodInput,
  UpstreamSupplierEndpoint,
  UpdateUpstreamAccountRequest,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import { ResourcePicker, emptyResourceSelection, toEntitlements, toSelection, type ResourceSelection } from './resourcePicker';
import { accountCopyName } from './accountCopy';
import { upstreamService } from './upstreamService';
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
  MultiplierRangeFilter,
  type MultiplierRangeValue,
  MultiplierValueFilter,
  primaryButtonClass,
  resolveGroupDisplayName,
  SearchBox,
  secondaryButtonClass,
  Section,
  selectClass,
  SidePanel,
  StatusBadge,
  TableState,
  TagBadge,
  type AccountGroupTagOption,
  tagOptionFromApi,
  TagFilter,
  UpstreamPageShell,
} from './components';
import { loadAccountGroupSnapshot } from './accountGroupPagination';
import { groupMemberCounts, type AccountGroupMembershipCache } from './accountGroupCounts';
import { buildDecimalFacetOptions, matchesDecimalFacet } from './decimalFacet';
import { AccountRowActions } from './accountRowActions';
import { syncAccountGroupMembership } from './accountGroupMembership';
import { AccountGroupMultiSelect } from './accountGroupMultiSelect';
import { filterAccountGroups } from './accountGroupFilter';
import {
  buildInitialAccountMemberships,
  normalizeAccountGroupIds,
  resolveInitialAccountGroupIds,
  setVisibleAccountGroupsSelected,
  summarizeAccountGroupSelection,
} from './accountGroupSelection';

type TranslationFunction = ReturnType<typeof useTranslation>['t'];

/** 左侧分组列表的「未分组」虚拟条目 key（null 表示「全部账号」） */
const UNGROUPED_KEY = '__ungrouped__';

/** 供应商未配置认证方式时一键播种的默认认证方式（与供应商页默认模板一致） */
const DEFAULT_ACCOUNT_AUTH_METHOD: UpstreamSupplierAuthMethodInput = {
  authMethodCode: 'api-key',
  authMethodName: 'API Key',
  authType: 'api_key',
  priority: 100,
  status: 1,
  configSchema: {},
  runtimeAuthConfig: { credentialTransport: 'bearer', credentialParameter: null, defaultHeaders: {} },
};

/** 账号级协议 Base URL 覆盖行：勾选 = 覆盖供应商配置；未勾选 = 继承供应商配置 */
interface ProtocolOverride {
  enabled: boolean;
  baseUrl: string;
}

/** 账号弹窗模式：新建 / 编辑 / 复制（复制沿用来源配置，但提交时创建新账号）。 */
type AccountModalMode = 'create' | 'edit' | 'copy';

interface AccountEditorState {
  mode: AccountModalMode;
  /** 编辑或复制的来源账号；新建时为 null。 */
  account: UpstreamAccount | null;
}

/** 仅提交勾选且已填写的协议覆盖（留空行视为继承供应商，不提交） */
function enabledProtocolConfigs(overrides: Record<string, ProtocolOverride>): LlmProtocolConfig[] {
  return Object.entries(overrides)
    .filter(([, entry]) => entry.enabled && entry.baseUrl.trim() !== '')
    .map(([protocolCode, entry]) => ({ protocolCode: protocolCode as LlmProtocolConfig['protocolCode'], baseUrl: entry.baseUrl.trim() }));
}

function parseProtocolConfigs(form: FormData): LlmProtocolConfig[] {
  const raw = String(form.get('protocols') ?? '[]').trim();
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is LlmProtocolConfig =>
      typeof item === 'object' && item !== null
      && typeof (item as LlmProtocolConfig).protocolCode === 'string'
      && typeof (item as LlmProtocolConfig).baseUrl === 'string');
  } catch {
    return [];
  }
}

/** 新建账号默认认证方式：优先标准 API Key（code api-key），其次任意 api_key 类型，再取首个 */
function defaultAuthMethodCode(methods: UpstreamSupplierAuthMethod[]): string {
  return methods.find((method) => method.authMethodCode === 'api-key')?.authMethodCode
    ?? methods.find((method) => method.authType === 'api_key')?.authMethodCode
    ?? methods[0]?.authMethodCode
    ?? '';
}

function groupEntryClass(selected: boolean): string {
  return `flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left transition-colors ${selected ? 'bg-lobster-50 dark:bg-lobster-500/10' : 'hover:bg-slate-50 dark:hover:bg-white/5'}`;
}

function iconToolClass(active: boolean): string {
  return `flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors ${active ? 'bg-lobster-50 text-lobster-600 dark:bg-lobster-500/10 dark:text-lobster-300' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/5 dark:hover:text-slate-200'}`;
}

export function UpstreamAccountAdmin() {
  return (
    <UpstreamPageShell>
      <AccountAdminPanel />
    </UpstreamPageShell>
  );
}

export function AccountAdminPanel() {
  const { t, i18n } = useTranslation();
  const [items, setItems] = useState<UpstreamAccount[]>([]);
  const [groups, setGroups] = useState<UpstreamAccountGroup[]>([]);
  const [groupTotal, setGroupTotal] = useState(0);
  const [groupsTruncated, setGroupsTruncated] = useState(false);
  const [memberships, setMemberships] = useState<AccountGroupMembershipCache>({});
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<GroupTypeFilterValue>('all');
  const [multiplierRange, setMultiplierRange] = useState<MultiplierRangeValue>(EMPTY_MULTIPLIER_RANGE);
  const [multiplierValue, setMultiplierValue] = useState('');
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  // 标签字典：分组名标签由服务端字典驱动（内置 + 自定义，带译文与颜色）。
  const [tagOptions, setTagOptions] = useState<AccountGroupTagOption[]>([]);
  useEffect(() => {
    let cancelled = false;
    void upstreamService.accountGroupTags
      .list()
      .then((rows) => { if (!cancelled) setTagOptions(rows.map(tagOptionFromApi)); })
      .catch(() => { if (!cancelled) setTagOptions([]); });
    return () => { cancelled = true; };
  }, []);
  const tagOptionByCode = useMemo(() => new Map(tagOptions.map((option) => [option.code, option])), [tagOptions]);
  const selectableTags = useMemo(() => tagOptions.filter((option) => option.status === 1), [tagOptions]);
  const [groupSearchOpen, setGroupSearchOpen] = useState(false);
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const [groupQuery, setGroupQuery] = useState('');
  const [suppliers, setSuppliers] = useState<UpstreamSupplier[]>([]);
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [membersLoading, setMembersLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusPendingId, setStatusPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editor, setEditor] = useState<AccountEditorState | null>(null);
  const [selected, setSelected] = useState<UpstreamAccount | null>(null);
  const [selectedSection, setSelectedSection] = useState<'credentials' | 'resources' | 'verification'>('credentials');
  const [autoVerifySelected, setAutoVerifySelected] = useState(false);
  const [groupsTarget, setGroupsTarget] = useState<UpstreamAccount | null>(null);
  const [moveTarget, setMoveTarget] = useState<UpstreamAccount | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UpstreamAccount | null>(null);
  const [deleteTargetGroups, setDeleteTargetGroups] = useState<UpstreamAccountGroup[]>([]);
  const [removeFromGroups, setRemoveFromGroups] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [pageInfo, setPageInfo] = useState<{ totalItems?: string | number } | null>(null);

  const selectedKeyRef = useRef<string | null>(null);
  useEffect(() => { selectedKeyRef.current = selectedKey; }, [selectedKey]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [accountPage, supplierPage, groupSnapshot] = await Promise.all([
        upstreamService.accounts.list({ page, pageSize, q: appliedQuery || undefined }),
        upstreamService.suppliers.list({ page: 1, pageSize: 200 }),
        // 分组的类型/标签/倍率筛选都在客户端生效，必须拉全（上限内）才能让筛选项、计数与结果一致。
        loadAccountGroupSnapshot((groupPage, groupPageSize) => upstreamService.accountGroups.list({ page: groupPage, pageSize: groupPageSize })),
      ]);
      setGroups(groupSnapshot.items);
      setGroupTotal(groupSnapshot.total);
      setGroupsTruncated(groupSnapshot.truncated);
      setItems(accountPage.items);
      setPageInfo(accountPage.pageInfo ?? null);
      setSuppliers(supplierPage.items);
      setSelectedKey((current) => current === null || current === UNGROUPED_KEY || groupSnapshot.items.some((group) => group.id === current) ? current : null);
      setSelected((current) => current ? accountPage.items.find((item) => item.id === current.id) ?? null : null);
      // 只保留仍存在的分组成员缓存；当前选中分组的成员由下方的成员明细 effect 在 load 后重新拉取，保证数据新鲜。
      // 侧栏计数来自分组列表自带的 memberCount，不依赖这份缓存，因此无需为显示计数批量查询成员。
      setMemberships((current) => {
        const known = new Set(groupSnapshot.items.map((group) => group.id));
        const selected = selectedKeyRef.current;
        const next: AccountGroupMembershipCache = {};
        for (const [groupId, memberIds] of Object.entries(current)) {
          if (known.has(groupId) && groupId !== selected) next[groupId] = memberIds;
        }
        return next;
      });
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setLoading(false);
    }
  }, [appliedQuery, page, pageSize, t]);

  useEffect(() => { void load(); }, [load]);

  // 侧栏计数直接取分组列表自带的服务端聚合值（memberCount），一个请求即可显示全部分组：
  // 不再为计数逐组查询成员接口。成员关系只在真正需要成员明细时加载——点选某个分组后
  // 用成员接口取当前页账号在该分组内的明细，或「未分组」视图需要判定账号是否属于任一分组。
  useEffect(() => {
    let cancelled = false;
    if (selectedKey === null) {
      setMembersLoading(false);
      return;
    }
    const targets: UpstreamAccountGroup[] = [];
    if (selectedKey === UNGROUPED_KEY) {
      targets.push(...groups.filter((group) => !(group.id in memberships)));
    } else {
      const group = groups.find((item) => item.id === selectedKey);
      if (group && !(selectedKey in memberships)) targets.push(group);
    }
    if (targets.length === 0) {
      setMembersLoading(false);
      return;
    }
    setMembersLoading(true);
    Promise.all(targets.map((group) => upstreamService.accountGroups.listMembers(group.id)))
      .then((pages) => {
        if (cancelled) return;
        setMemberships((current) => {
          const next = { ...current };
          targets.forEach((group, index) => { next[group.id] = pages[index].map((member) => member.accountId); });
          return next;
        });
      })
      .catch((cause) => {
        if (!cancelled) setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
      })
      .finally(() => {
        if (!cancelled) setMembersLoading(false);
      });
    return () => { cancelled = true; };
  }, [selectedKey, groups, memberships, t]);

  const totalAccountCount = Number(pageInfo?.totalItems ?? items.length);
  const { visibleItems, ungroupedCount } = useMemo(() => {
    const groupedIds = new Set(Object.values(memberships).flat());
    // 计数针对当前服务端页（账号列表按页加载）；跨页统计需要服务端查询。
    const ungroupedCount = items.filter((item) => !groupedIds.has(item.id)).length;
    let visibleItems: UpstreamAccount[];
    if (selectedKey === null) {
      visibleItems = items;
    } else if (selectedKey === UNGROUPED_KEY) {
      // 补全成员关系期间不展示不完整的过滤结果，由 TableState 显示加载态
      visibleItems = membersLoading ? [] : items.filter((item) => !groupedIds.has(item.id));
    } else {
      const memberIds = new Set(memberships[selectedKey] ?? []);
      visibleItems = items.filter((item) => memberIds.has(item.id));
    }
    return { visibleItems, ungroupedCount };
  }, [items, memberships, selectedKey, membersLoading]);

  const filteredGroups = useMemo(() => {
    let next = typeFilter === 'all' ? groups : groups.filter((group) => group.groupType === typeFilter);
    if (multiplierValue !== '') next = next.filter((group) => matchesDecimalFacet(group.saleMultiplier, multiplierValue));
    else if (hasMultiplierFilter(multiplierRange)) next = next.filter((group) => matchesMultiplierRange(group, multiplierRange));
    if (tagFilter.length > 0) next = next.filter((group) => matchesTagFilter(group, tagFilter));
    if (groupQuery.trim() !== '') {
      const q = groupQuery.trim().toLowerCase();
      next = next.filter((group) => resolveGroupDisplayName(group, i18n.language).toLowerCase().includes(q) || group.groupCode.toLowerCase().includes(q));
    }
    return next;
  }, [groups, typeFilter, multiplierRange, multiplierValue, tagFilter, groupQuery, i18n.language]);

  // 已配置倍率选项按全部分组统计，切换类型/标签时选项不会消失，选中项始终可见可取消。
  const multiplierOptions = useMemo(() => buildDecimalFacetOptions(groups, (group) => group.saleMultiplier), [groups]);

  const groupListFiltered = typeFilter !== 'all' || hasMultiplierFilter(multiplierRange) || multiplierValue !== '' || tagFilter.length > 0 || groupQuery.trim() !== '';
  const activeFilterCount = (typeFilter !== 'all' ? 1 : 0) + (tagFilter.length > 0 ? 1 : 0) + (hasMultiplierFilter(multiplierRange) || multiplierValue !== '' ? 1 : 0);

  // 精确倍率与区间过滤互斥：选择倍率时清空区间，输入区间时清空精确倍率，避免两个条件叠加导致空结果。
  const changeMultiplierValue = (next: string) => {
    setMultiplierValue(next);
    if (next !== '') setMultiplierRange(EMPTY_MULTIPLIER_RANGE);
  };

  const changeMultiplierRange = (next: MultiplierRangeValue) => {
    setMultiplierRange(next);
    if (hasMultiplierFilter(next)) setMultiplierValue('');
  };

  const changeTypeFilter = (next: GroupTypeFilterValue) => {
    setTypeFilter(next);
    // 当前选中分组不属于新类型时回退到「全部账号」
    if (selectedKey !== null && selectedKey !== UNGROUPED_KEY) {
      const group = groups.find((item) => item.id === selectedKey);
      if (group && next !== 'all' && group.groupType !== next) setSelectedKey(null);
    }
  };

  const submitAccount = async (event: FormEvent<HTMLFormElement>, selection: ResourceSelection, apiKeyMasked: string, apiKeyOriginal: string, groupIds: string[], resourcesChanged: boolean) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const form = new FormData(event.currentTarget);
      const saveResources = async (account: UpstreamAccount) => {
        // 只有用户真正改动过资源选择时才替换，避免打开编辑弹窗后直接保存
        // 把未展示/未加载的资源绑定当空集合清掉；用户清空全部资源时
        // selection 为空但 resourcesChanged=true，仍然提交空集合。
        if (!resourcesChanged) return;
        await upstreamService.accounts.replaceResources(account, { items: toEntitlements(selection) });
      };
      // 创建模式选中的多个分组在同一创建请求内写入隶属关系
      // （后端在同一事务内写入，不再逐个分组拉成员列表全量替换）。
      // 仅编辑模式更新原记录；新建与复制都创建新账号
      const editingAccount = editor?.mode === 'edit' ? editor.account : null;
      if (editingAccount) {
        const updated = await upstreamService.accounts.update(editingAccount, updateAccountInput(form, t));
        // 编辑模式：只有真正改动了明文密钥才创建新凭证。
        // 输入框回填的是明文，不能用掩码做“未修改”的比较基准，否则每次保存
        // 都会把同一把 Key 复制成一条新凭证（credential_version 无限增长）。
        const apiKey = String(form.get('apiKey') ?? '').trim();
        if (apiKey && apiKey !== apiKeyOriginal && apiKey !== apiKeyMasked) {
          await upstreamService.accounts.createCredential(updated.id, {
            credentialName: 'primary',
            secret: apiKey,
            priority: 100,
          });
        }
        await saveResources(updated);
      } else {
        const input = createAccountInput(form, t);
        const memberships = buildInitialAccountMemberships(groups, groupIds);
        const created = await upstreamService.accounts.create({
          ...input,
          memberships,
        });
        try {
          await saveResources(created);
        } catch (cause) {
          // 账号已创建但分组/资源保存失败：打开右侧详情提示重试
          setEditor(null);
          setSelected(created);
          setError(t('admin.upstream.account.errors.resourcesNotSaved'));
          await load();
          return;
        }
      }
      setEditor(null);
      await load();
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setBusy(false);
    }
  };

  // 删除确认直接使用账号读模型返回的 groupIds，无需再逐组扫描成员接口。
  const openDeleteDialog = (account: UpstreamAccount) => {
    setDeleteTarget(account);
    setRemoveFromGroups(true);
    const memberGroupIds = new Set(normalizeAccountGroupIds(groups, account.groupIds));
    setDeleteTargetGroups(groups.filter((group) => memberGroupIds.has(group.id)));
  };

  // 从所属分组中移除账号（全量替换成员列表，保留其余成员的配置）
  const removeAccountFromGroups = async (account: UpstreamAccount, accountGroups: UpstreamAccountGroup[]) => {
    await Promise.all(accountGroups.map(async (group) => {
      const members = await upstreamService.accountGroups.listMembers(group.id);
      const remaining = members
        .filter((member) => member.accountId !== account.id)
        .map(({ accountId, enabled, priority, routingWeight, status, supportedModels }) => ({ accountId, enabled, priority, routingWeight, status, supportedModels }));
      await upstreamService.accountGroups.replaceMembers(group, { items: remaining });
    }));
  };

  const deleteAccount = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setError(null);
    try {
      if (removeFromGroups && deleteTargetGroups.length > 0) {
        await removeAccountFromGroups(deleteTarget, deleteTargetGroups);
      }
      await upstreamService.accounts.delete(deleteTarget);
      setSelected((current) => current?.id === deleteTarget.id ? null : current);
      setDeleteTarget(null);
      await load();
    } catch (cause) {
      // 并发场景下账号仍属于分组（缓存/检查过期）时，显示专门提示而非通用冲突文案
      const problem = (cause as { problem?: { code?: number | string } } | undefined)?.problem;
      setError(problem?.code === 40901
        ? t('admin.upstream.account.errors.deleteInGroup')
        : errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setBusy(false);
    }
  };

  const toggleAccountStatus = async (account: UpstreamAccount) => {
    if (busy || statusPendingId) return;
    setBusy(true);
    setStatusPendingId(account.id);
    setError(null);
    try {
      const updated = await upstreamService.accounts.update(account, { status: account.status === 1 ? 0 : 1 });
      setItems((current) => current.map((item) => item.id === account.id ? updated : item));
      setSelected((current) => current?.id === account.id ? updated : current);
      // 启用一个没有有效凭证的账号会得到“已启用但永远不可路由”的状态：
      // 列表页不展示凭证，直接在启用后探测一次并给出明确告警。
      if (updated.status === 1) {
        const credentials = await upstreamService.accounts.listCredentials(updated.id, { page: 1, pageSize: 200 });
        if (!credentials.some((credential) => credential.status === 1 && credential.isActive)) {
          setError(t('admin.upstream.account.credentials.missingActiveWarning'));
        }
      }
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setBusy(false);
      setStatusPendingId(null);
    }
  };

  const openAccountDetails = (
    account: UpstreamAccount,
    section: 'credentials' | 'resources' | 'verification' = 'credentials',
    autoVerify = false,
  ) => {
    setSelected(account);
    setSelectedSection(section);
    setAutoVerifySelected(autoVerify);
  };

  const closeAccountDetails = () => {
    setSelected(null);
    setSelectedSection('credentials');
    setAutoVerifySelected(false);
  };

  const completeAccountMove = async (message: string) => {
    setMoveTarget(null);
    setError(null);
    setNotice(message);
    await load();
  };

  const openAccountGroups = (account: UpstreamAccount) => {
    setNotice(null);
    setGroupsTarget(account);
  };

  const openAccountMove = (account: UpstreamAccount) => {
    setNotice(null);
    setMoveTarget(account);
  };

  const supplierName = (supplierId: string) => suppliers.find((item) => item.id === supplierId)?.displayName ?? supplierId;

  const selectedGroup = groups.find((group) => group.id === selectedKey) ?? null;
  const contextName = selectedKey === null
    ? t('admin.upstream.account.groups.all')
    : selectedKey === UNGROUPED_KEY
      ? t('admin.upstream.account.groups.ungrouped')
      : selectedGroup ? resolveGroupDisplayName(selectedGroup, i18n.language) : '';
  const emptyText = selectedKey === UNGROUPED_KEY
    ? t('admin.upstream.account.groups.ungroupedEmpty')
    : selectedKey !== null
      ? t('admin.upstream.account.groups.groupEmpty')
      : t('admin.upstream.account.empty');
  // 「未分组」计数需要知道所有分组的成员关系（它不在任何分组内）
  const allMembershipsLoaded = groups.every((group) => group.id in memberships);
  // 每个分组自带的账号个数：不再依赖成员接口，打开页面即可显示
  const memberCounts = groupMemberCounts(groups);

  const selectedFormGroupId = selectedKey !== null && selectedKey !== UNGROUPED_KEY ? selectedKey : null;
  const initialFormGroupIds = editor
    ? resolveInitialAccountGroupIds({
      groups,
      selectedGroupId: selectedFormGroupId,
      sourceGroupIds: editor.mode === 'copy' ? editor.account?.groupIds : undefined,
    })
    : [];

  return (
    <div className="grid min-h-0 flex-1 auto-rows-[minmax(0,1fr)] gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
      <aside className="flex min-h-0 flex-col rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-white/5">
        <header className="flex items-center gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-white/10">
          <Layers3 className="h-4 w-4 shrink-0 text-slate-400" />
          {groupSearchOpen ? (
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input autoFocus value={groupQuery} onChange={(event) => setGroupQuery(event.currentTarget.value)} placeholder={t('admin.upstream.accountGroup.search.placeholder')} className="h-8 w-full rounded-md border border-slate-300 bg-white pl-8 pr-8 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-lobster-500 focus:ring-2 focus:ring-lobster-500/15 dark:border-white/10 dark:bg-white/5 dark:text-white" />
              {groupQuery.trim() !== '' ? <button type="button" className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 transition-colors hover:text-slate-600 dark:hover:text-slate-200" onClick={() => setGroupQuery('')} title={t('common.actions.clear')}><X className="h-3.5 w-3.5" /></button> : null}
            </div>
          ) : (
            <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900 dark:text-white">{t('admin.upstream.account.groups.title')}</h3>
          )}
          <div className="flex shrink-0 items-center gap-0.5">
            <button type="button" className={iconToolClass(groupSearchOpen || groupQuery.trim() !== '')} onClick={() => setGroupSearchOpen((current) => !current)} title={t('common.actions.search')} aria-label={t('common.actions.search')} aria-expanded={groupSearchOpen}><Search className="h-4 w-4" /></button>
            <div className="relative">
              <button type="button" className={iconToolClass(filterPanelOpen || activeFilterCount > 0)} onClick={() => setFilterPanelOpen((current) => !current)} title={t('admin.upstream.account.groups.filter')} aria-label={t('admin.upstream.account.groups.filter')} aria-expanded={filterPanelOpen}><SlidersHorizontal className="h-4 w-4" />{activeFilterCount > 0 ? <span className="absolute -right-0.5 -top-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-lobster-600 px-0.5 text-[9px] font-semibold text-white">{activeFilterCount}</span> : null}</button>
              {filterPanelOpen ? (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setFilterPanelOpen(false)} />
                  <div className="absolute right-0 top-full z-50 mt-1 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-white/10 dark:bg-[#1a1a1a]">
                    <GroupTypeFilter value={typeFilter} onChange={changeTypeFilter} />
                    <TagFilter value={tagFilter} onChange={setTagFilter} tags={selectableTags} className="mt-3" />
                    <MultiplierValueFilter options={multiplierOptions} value={multiplierValue} onChange={changeMultiplierValue} className="mt-3" />
                    <MultiplierRangeFilter value={multiplierRange} onChange={changeMultiplierRange} className="mt-3" />
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-2">
          <button type="button" className={groupEntryClass(selectedKey === null)} onClick={() => setSelectedKey(null)}>
            <span className="min-w-0"><span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-200">{t('admin.upstream.account.groups.all')}</span></span>
            <span className="shrink-0 text-xs text-slate-400">{t('admin.upstream.account.groups.accountCount', { count: totalAccountCount })}</span>
          </button>
          <button type="button" className={groupEntryClass(selectedKey === UNGROUPED_KEY)} onClick={() => setSelectedKey(UNGROUPED_KEY)}>
            <span className="min-w-0"><span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-200">{t('admin.upstream.account.groups.ungrouped')}</span></span>
            {allMembershipsLoaded ? <span className="shrink-0 text-xs text-slate-400">{t('admin.upstream.account.groups.accountCount', { count: ungroupedCount })}</span> : null}
          </button>
          <div className="my-2 border-t border-slate-200 dark:border-white/10" />
          {filteredGroups.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-slate-500 dark:text-slate-400">{t(groupListFiltered ? 'admin.upstream.accountGroup.filter.empty' : 'admin.upstream.account.groups.empty')}</p>
          ) : filteredGroups.map((group) => (
            <button key={group.id} type="button" className={groupEntryClass(selectedKey === group.id)} onClick={() => setSelectedKey(group.id)}>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-200">{resolveGroupDisplayName(group, i18n.language)}</span>
                <span className="block truncate font-mono text-xs text-slate-400">{group.groupCode}</span>
                {group.tags && group.tags.length > 0 ? <span className="mt-0.5 flex flex-wrap gap-1">{group.tags.map((tag) => <TagBadge key={tag} code={tag} tag={tagOptionByCode.get(tag)} small />)}</span> : null}
                <span className="block truncate font-mono text-xs text-slate-400">{t('admin.upstream.accountGroup.table.saleMultiplier')} ×{formatDecimalDisplay(group.saleMultiplier)}</span>
              </span>
              <span className="shrink-0 text-xs text-slate-400">{t('admin.upstream.account.groups.accountCount', { count: memberCounts[group.id] ?? 0 })}</span>
            </button>
          ))}
        </div>
        {groupsTruncated ? (
          <p className="shrink-0 border-t border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
            {t('admin.upstream.account.groups.truncated', { shown: groups.length, total: groupTotal })}
          </p>
        ) : null}
      </aside>
      <div className="flex min-h-0 flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SearchBox value={query} placeholder={t('admin.upstream.account.search.placeholder')} onChange={setQuery} onSubmit={setAppliedQuery} />
          <div className="flex gap-2">
            <button type="button" className={secondaryButtonClass} onClick={() => void load()} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />{t('common.actions.refresh')}</button>
            <button type="button" className={primaryButtonClass} onClick={() => setEditor({ mode: 'create', account: null })} disabled={suppliers.length === 0 || groups.length === 0}><Plus className="h-4 w-4" />{t('admin.upstream.account.actions.new')}</button>
          </div>
        </div>
        <nav className="flex min-w-0 items-center gap-1.5 text-sm" aria-label={t('admin.upstream.account.groups.title')}>
          <button type="button" className="shrink-0 text-slate-500 transition-colors hover:text-lobster-600 dark:text-slate-400 dark:hover:text-lobster-400" onClick={() => setSelectedKey(null)}>{t('admin.upstream.account.groups.title')}</button>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          {selectedKey === null ? (
            <span className="truncate font-medium text-slate-900 dark:text-white">{t('admin.upstream.account.groups.all')}</span>
          ) : selectedKey === UNGROUPED_KEY ? (
            <span className="truncate font-medium text-slate-900 dark:text-white">{t('admin.upstream.account.groups.ungrouped')}</span>
          ) : selectedGroup ? (
            <>
              <button type="button" className="shrink-0 text-slate-500 transition-colors hover:text-lobster-600 dark:text-slate-400 dark:hover:text-lobster-400" onClick={() => { setTypeFilter(selectedGroup.groupType); setSelectedKey(null); }}>{t(`admin.upstream.accountGroup.groupType.${selectedGroup.groupType}`)}</button>
              <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="truncate font-medium text-slate-900 dark:text-white">{contextName}</span>
            </>
          ) : null}
          <span className="ml-1 shrink-0 text-xs text-slate-400">{t('admin.upstream.account.groups.accountCount', { count: visibleItems.length })}</span>
        </nav>
        <InlineError message={error} />
        {notice ? (
          <div role="status" className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0 break-words">{notice}</span>
          </div>
        ) : null}
        <AdminTableShell>
          <table className="w-full min-w-[1040px] text-left text-sm">
            <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase text-slate-500 dark:bg-[#111] dark:text-slate-400">
              <tr><th className="px-4 py-3">{t('admin.upstream.account.table.account')}</th><th className="px-4 py-3">{t('admin.upstream.account.table.supplier')}</th><th className="px-4 py-3">{t('admin.upstream.account.table.authentication')}</th><th className="px-4 py-3">{t('admin.upstream.account.table.costMultiplier')}</th><th className="px-4 py-3">{t('admin.upstream.account.table.quota')}</th><th className="px-4 py-3">{t('admin.upstream.account.table.status')}</th><th className="px-4 py-3 text-right">{t('admin.upstream.account.table.actions')}</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {visibleItems.length === 0 ? <TableState loading={loading || membersLoading} empty={emptyText} colSpan={7} /> : visibleItems.map((account) => (
              <tr key={account.id} className="text-slate-700 hover:bg-slate-50/80 dark:text-slate-200 dark:hover:bg-white/[0.03]">
                <td className="px-4 py-3"><button type="button" className="text-left" onClick={() => openAccountDetails(account)}><span className="block font-semibold text-slate-900 dark:text-white">{account.accountName}</span><span className="block font-mono text-xs text-slate-500">{account.accountCode}</span>{account.mockEnabled ? <span className="mt-1 inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">{t('admin.upstream.account.table.mock')}</span> : null}</button></td>
                <td className="px-4 py-3"><span className="font-medium">{supplierName(account.supplierId)}</span><span className="block text-xs text-slate-500">{account.supplierCode}</span></td>
                <td className="px-4 py-3"><span className="font-mono text-xs">{account.authMethodCode}</span></td>
                <td className="px-4 py-3 font-mono">{formatDecimalDisplay(account.contractCostMultiplier)}</td>
                <td className="px-4 py-3"><span>{formatDecimalDisplay(account.quotaUsed, '0')} / {formatDecimalDisplay(account.quotaLimit)}</span><span className="block text-xs text-slate-500">{t('admin.upstream.account.table.rpm', { value: account.rpmLimit ?? '-' })}</span></td>
                <td className="px-4 py-3"><StatusBadge status={account.status} healthy={account.healthStatus} /></td>
                <td className="px-4 py-3">
                  <AccountRowActions
                    account={account}
                    disabled={busy}
                    statusPending={statusPendingId === account.id}
                    onEdit={() => setEditor({ mode: 'edit', account })}
                    onToggleStatus={() => void toggleAccountStatus(account)}
                    onCredentials={() => openAccountDetails(account, 'credentials')}
                    onResources={() => openAccountDetails(account, 'resources')}
                    onVerify={() => openAccountDetails(account, 'verification', true)}
                    onGroups={() => openAccountGroups(account)}
                    onMove={() => openAccountMove(account)}
                    onCopyTo={() => setEditor({ mode: 'copy', account })}
                    onCopy={() => setEditor({ mode: 'copy', account })}
                    onDelete={() => void openDeleteDialog(account)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </AdminTableShell>
        {pageInfo ? (
          <BottomPagination
            hasNextPage={Number(pageInfo.totalItems ?? 0) > page * pageSize}
            itemCount={visibleItems.length}
            nextLabel={t('common.pagination.next', 'Next page')}
            onNextPage={() => setPage((current) => current + 1)}
            onPageSizeChange={(nextPageSize) => { setPage(1); setPageSize(nextPageSize); }}
            onPreviousPage={() => setPage((current) => Math.max(1, current - 1))}
            page={page}
            pageLabel={t('common.pagination.page', 'Page {page}')}
            pageSize={pageSize}
            pageSizeLabel={t('common.pagination.rows', 'Rows')}
            pageSizeOptions={[20, 50, 100]}
            previousLabel={t('common.pagination.previous', 'Previous page')}
            showingLabel={t('common.pagination.showing', 'Showing')}
          />
        ) : null}
        {editor ? (
          <AccountModal
            mode={editor.mode}
            account={editor.account}
            suppliers={suppliers}
            groups={groups}
            initialGroupIds={initialFormGroupIds}
            busy={busy}
            onSubmit={submitAccount}
            onClose={() => setEditor(null)}
          />
        ) : null}
        {selected ? (
          <AccountCredentials
            account={selected}
            supplier={suppliers.find((item) => item.id === selected.supplierId) ?? null}
            focusSection={selectedSection}
            autoVerify={autoVerifySelected}
            onClose={closeAccountDetails}
            onAccountChanged={(account) => {
              setSelected(account);
              setItems((current) => current.map((item) => item.id === account.id ? account : item));
            }}
          />
        ) : null}
        {groupsTarget ? (
          <AccountGroupsModal
            account={groupsTarget}
            groups={groups}
            groupsTruncated={groupsTruncated}
            onSaved={() => load()}
            onClose={() => setGroupsTarget(null)}
          />
        ) : null}
        {moveTarget ? (
          <AccountMoveModal
            account={moveTarget}
            groups={groups}
            groupsTruncated={groupsTruncated}
            onCompleted={completeAccountMove}
            onClose={() => setMoveTarget(null)}
          />
        ) : null}
        {deleteTarget ? <ConfirmDialog
          title={t('admin.upstream.account.delete.title')}
          description={deleteTargetGroups.length > 0
            ? t('admin.upstream.account.delete.inGroups', {
                count: deleteTargetGroups.length,
                names: deleteTargetGroups.map((group) => resolveGroupDisplayName(group, i18n.language)).join(i18n.language.toLowerCase().startsWith('zh') ? '、' : ', '),
              })
            : t('admin.upstream.account.delete.description', { name: deleteTarget.accountName })}
          confirmLabel={t('common.actions.delete')}
          confirmDisabled={deleteTargetGroups.length > 0 && !removeFromGroups}
          tone="danger"
          isBusy={busy}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => void deleteAccount()}
        >
          {deleteTargetGroups.length > 0 ? (
            <label className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
              <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-lobster-600" checked={removeFromGroups} onChange={(event) => setRemoveFromGroups(event.currentTarget.checked)} />
              <span>{t('admin.upstream.account.delete.removeFromGroups', { count: deleteTargetGroups.length })}</span>
            </label>
          ) : null}
        </ConfirmDialog> : null}
      </div>
    </div>
  );
}

function RowField({ label, required, className, children }: { label: string; required?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={`grid min-w-0 grid-cols-[120px_minmax(0,1fr)] items-center gap-3 ${className ?? ''}`}>
      <span className="text-right text-sm font-medium text-slate-700 dark:text-slate-200">{label}{required ? <span className="ml-1 text-red-500">*</span> : null}</span>
      {children}
    </div>
  );
}

function AccountModal({ mode, account, suppliers, groups, initialGroupIds, busy, onSubmit, onClose }: {
  mode: AccountModalMode;
  account: UpstreamAccount | null;
  suppliers: UpstreamSupplier[];
  groups: UpstreamAccountGroup[];
  initialGroupIds: string[];
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>, selection: ResourceSelection, apiKeyMasked: string, apiKeyOriginal: string, groupIds: string[], resourcesChanged: boolean) => void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const isCopy = mode === 'copy';
  const isEdit = mode === 'edit';
  const [supplierId, setSupplierId] = useState(account?.supplierId ?? suppliers[0]?.id ?? '');
  const [groupIds, setGroupIds] = useState<string[]>(initialGroupIds);
  const [authMethods, setAuthMethods] = useState<UpstreamSupplierAuthMethod[]>([]);
  const [endpoints, setEndpoints] = useState<UpstreamSupplierEndpoint[]>([]);
  const [authMethodCode, setAuthMethodCode] = useState(account?.authMethodCode ?? '');
  const [catalog, setCatalog] = useState<UpstreamResourceCatalogResponse | null>(null);
  const [selection, setSelection] = useState<ResourceSelection>(emptyResourceSelection());
  // 复制模式预填来源账号的授权资源，因此需要在创建后主动写入一次
  const [resourcesDirty, setResourcesDirty] = useState(isCopy);
  const [apiKeyMasked, setApiKeyMasked] = useState('');
  const [apiKeyOriginal, setApiKeyOriginal] = useState('');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [apiKeyCredentialId, setApiKeyCredentialId] = useState('');
  const [apiKeyRevealLoading, setApiKeyRevealLoading] = useState(false);
  const [apiKeyRevealError, setApiKeyRevealError] = useState<string | null>(null);
  const [preferredEndpointId, setPreferredEndpointId] = useState('');
  const [preferredEndpointStale, setPreferredEndpointStale] = useState(false);
  const [resourcesLoading, setResourcesLoading] = useState(true);
  // 复制模式预填认证方式/首选端点依赖供应商配置，未加载完不允许提交
  const [supplierConfigLoading, setSupplierConfigLoading] = useState(true);
  const [groupMissing, setGroupMissing] = useState(false);
  const [seedingAuth, setSeedingAuth] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [showApiKey, setShowApiKey] = useState(false);
  // Base URL 配置区：账号级默认地址 + 各 LLM 协议独立覆盖（账号配置优先于供应商配置）
  const [defaultBaseUrl, setDefaultBaseUrl] = useState(account?.defaultBaseUrl ?? '');
  const [protocolOverrides, setProtocolOverrides] = useState<Record<string, ProtocolOverride>>({});
  const [protocolUrlError, setProtocolUrlError] = useState(false);

  // 供应商/账号切换时同步协议覆盖区：账号覆盖是相对供应商的配置，
  // 仅保留与当前供应商协议匹配的覆盖行；编辑模式回填账号自身配置，其余继承供应商
  useEffect(() => {
    const supplier = suppliers.find((item) => item.id === supplierId) ?? null;
    const supplierProtocols = supplier?.protocols ?? [];
    const accountIsCurrent = !!account && account.supplierId === supplierId;
    setProtocolUrlError(false);
    setProtocolOverrides((current) => {
      const next: Record<string, ProtocolOverride> = {};
      for (const protocol of supplierProtocols) {
        const accountOverride = accountIsCurrent
          ? (account?.protocols ?? []).find((item) => item.protocolCode === protocol.protocolCode)
          : undefined;
        const previous = current[protocol.protocolCode];
        next[protocol.protocolCode] = {
          enabled: accountOverride ? true : (previous?.enabled ?? false),
          baseUrl: accountOverride?.baseUrl ?? previous?.baseUrl ?? protocol.baseUrl,
        };
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supplierId, account]);

  // 账号默认 Base URL 是账号级配置（与供应商选择无关）：仅在切换编辑目标时回填，
  // 不随供应商切换清除，也不覆盖创建模式下的用户输入
  useEffect(() => {
    if (account) setDefaultBaseUrl(account?.defaultBaseUrl ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account]);

  useEffect(() => {
    if (!supplierId) {
      setSupplierConfigLoading(false);
      return;
    }
    let cancelled = false;
    setSupplierConfigLoading(true);
    void Promise.all([
      upstreamService.suppliers.listAuthMethods(supplierId),
      upstreamService.suppliers.listEndpoints(supplierId),
    ]).then(([nextMethods, nextEndpoints]) => {
      if (cancelled) return;
      setAuthMethods(nextMethods);
      setEndpoints(nextEndpoints);
      // 编辑/复制模式：端点加载完成后回填当前首选端点；该端点已停用/不存在时回退为「自动选择」并提示，
      // 保存时提交 null，由后端清除失效绑定（更新语义：缺省=保持、null=清除、id=设置）。
      if (account) {
        const current = account.preferredEndpointId ?? '';
        const currentStillActive = current !== '' && nextEndpoints.some((endpoint) => endpoint.id === current && endpoint.status === 1);
        // 仅在未切换供应商、而当前首选端点已停用/删除时提示；切换供应商属于正常重绑流程，不提示
        setPreferredEndpointStale(current !== '' && !currentStillActive && account.supplierId === supplierId);
        setPreferredEndpointId((previous) => {
          if (previous !== '' && nextEndpoints.some((endpoint) => endpoint.id === previous && endpoint.status === 1)) return previous;
          return currentStillActive ? current : '';
        });
      }
      // 创建模式：默认选中 API Key（优先 code api-key，其次 api_key 类型）；切换供应商时重置选择，
      // 避免残留上一供应商的认证方式
      if (!account) {
        setAuthMethodCode(defaultAuthMethodCode(nextMethods));
      }
    }).catch((cause) => {
      if (!cancelled) setAuthError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    }).finally(() => {
      if (!cancelled) setSupplierConfigLoading(false);
    });
    return () => { cancelled = true; };
  }, [supplierId, account, t]);

  // 供应商未配置认证方式时一键播种默认 API Key 认证方式（后端验证/运行时按 auth_method_code
  // 关联供应商认证方式，供应商侧必须存在对应配置）
  const seedDefaultAuthMethod = async () => {
    const supplier = suppliers.find((item) => item.id === supplierId);
    if (!supplier) return;
    setSeedingAuth(true);
    setAuthError(null);
    try {
      await upstreamService.suppliers.replaceAuthMethods(supplier, { items: [DEFAULT_ACCOUNT_AUTH_METHOD] });
      const nextMethods = await upstreamService.suppliers.listAuthMethods(supplier.id);
      setAuthMethods(nextMethods);
      setAuthMethodCode(defaultAuthMethodCode(nextMethods));
    } catch (cause) {
      setAuthError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setSeedingAuth(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      upstreamService.fetchResourceCatalog(),
      account ? upstreamService.accounts.listResources(account.id) : Promise.resolve([]),
      // 复制模式不读取来源凭证：新账号必须录入自己的 API Key，避免静默复制密钥
      isEdit && account ? upstreamService.accounts.listCredentials(account.id, { page: 1, pageSize: 200 }) : Promise.resolve([]),
    ])
      .then(async ([nextCatalog, items, credentials]) => {
        if (cancelled) return;
        setCatalog(nextCatalog);
        if (!account) return;
        setSelection(toSelection(items.map(({ resourceCode, resourceGroupCode, grantType, priority, status }) => ({ resourceCode, resourceGroupCode, grantType, priority, status }))));
        if (!isEdit) return;
        const activeCredential = credentials.find((credential) => credential.status === 1 && credential.isActive)
          ?? credentials.find((credential) => credential.isActive)
          ?? credentials[0]
          ?? null;
        // 编辑面先用掩码占位；用户点击「显示」时走专用明文端点按需解密
        // 回填。输入框值与掩码或已揭示明文一致都表示未修改（不重发密钥），
        // 输入新值表示轮换。需要恢复停用凭据走服务端重激活（不经明文）。
        setApiKeyMasked(activeCredential?.maskedLabel ?? '');
        setApiKeyOriginal('');
        setApiKeyCredentialId(activeCredential?.id ?? '');
        setApiKeyRevealError(null);
        if (!activeCredential) {
          setApiKeyInput('');
          return;
        }
        setApiKeyInput(activeCredential.maskedLabel ?? '');
      })
      .catch((cause) => {
        if (!cancelled) setCatalog(null);
      })
      .finally(() => {
        if (!cancelled) setResourcesLoading(false);
      });
    return () => { cancelled = true; };
  }, [account, isEdit]);

  const selectedAuthMethod = authMethods.find((method) => method.authMethodCode === authMethodCode) ?? null;
  // 认证方式为 APIKEY 时显示 API Key 输入：创建模式必填，编辑模式回填当前
  // 掩码，点击显示时按需解密为明文，可直接查看与修改；留空表示保持当前密钥。
  const showApiKeyInput = selectedAuthMethod?.authType === 'api_key';
  const toggleApiKeyVisibility = async () => {
    if (showApiKey) {
      setShowApiKey(false);
      return;
    }
    setShowApiKey(true);
    if (!isEdit || !account || !apiKeyCredentialId || apiKeyOriginal !== '') return;
    setApiKeyRevealLoading(true);
    setApiKeyRevealError(null);
    try {
      const revealed = await upstreamService.accounts.revealCredentialSecret(
        account.id,
        apiKeyCredentialId,
      );
      setApiKeyInput(revealed.secret);
      setApiKeyOriginal(revealed.secret);
      setApiKeyMasked(revealed.maskedLabel ?? '');
    } catch (cause) {
      setApiKeyRevealError(
        errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t),
      );
      setShowApiKey(false);
    } finally {
      setApiKeyRevealLoading(false);
    }
  };
  const selectedSupplier = suppliers.find((item) => item.id === supplierId) ?? null;
  const protocolRows = (selectedSupplier?.protocols ?? []).map((protocol) => ({
    protocolCode: protocol.protocolCode,
    enabled: protocolOverrides[protocol.protocolCode]?.enabled ?? false,
    baseUrl: protocolOverrides[protocol.protocolCode]?.baseUrl ?? protocol.baseUrl,
  }));
  const setProtocolOverride = (protocolCode: string, enabled: boolean) => {
    setProtocolOverrides((current) => ({ ...current, [protocolCode]: { enabled, baseUrl: current[protocolCode]?.baseUrl ?? '' } }));
    setProtocolUrlError(false);
  };
  const setProtocolOverrideBaseUrl = (protocolCode: string, baseUrl: string) => {
    setProtocolOverrides((current) => ({ ...current, [protocolCode]: { enabled: current[protocolCode]?.enabled ?? false, baseUrl } }));
    setProtocolUrlError(false);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // 复制的资源/供应商配置仍在加载时不允许提交：否则预填内容会被静默丢弃
    if (isCopy && (resourcesLoading || supplierConfigLoading)) return;
    // 新建/复制账号必须至少归属一个账号分组
    if (!isEdit && groupIds.length === 0) {
      setGroupMissing(true);
      return;
    }
    // 已勾选的协议覆盖必须填写 Base URL（留空视为继承供应商，不提交）
    if (protocolRows.some((row) => row.enabled && !row.baseUrl.trim())) {
      setProtocolUrlError(true);
      return;
    }
    onSubmit(event, selection, apiKeyMasked, apiKeyOriginal, groupIds, catalog !== null && resourcesDirty);
  };

  return (
    <Modal
      title={isCopy
        ? t('admin.upstream.account.form.copyTitle')
        : isEdit
          ? t('admin.upstream.account.form.editTitle')
          : t('admin.upstream.account.form.createTitle')}
      description={isCopy && account
        ? t('admin.upstream.account.form.copyDescription', { name: account.accountName })
        : undefined}
      busy={busy || (isCopy && (resourcesLoading || supplierConfigLoading))}
      submitLabel={isEdit ? t('common.actions.saveChanges') : t('admin.upstream.account.form.createAction')}
      size="2xl"
      fillHeight
      maxHeightClass="max-h-[94vh]"
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <div className="grid gap-5 lg:h-full lg:min-h-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)] lg:grid-rows-[minmax(0,1fr)]">
        <div className="grid min-w-0 content-start gap-x-4 gap-y-3 md:grid-cols-2 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
          <RowField label={t('admin.upstream.account.form.accountName')} required><input name="accountName" className={inputClass} defaultValue={isCopy && account ? accountCopyName(account.accountName, t('admin.upstream.account.form.copyNameSuffix')) : account?.accountName} required /></RowField>
          <RowField label={t('admin.upstream.account.form.supplier')} required>
            <input type="hidden" name="supplierId" value={supplierId} />
            <SdkworkSearchableSelect
              className="h-9"
              value={supplierId}
              onValueChange={(value) => setSupplierId(value)}
              options={suppliers.map((supplier) => ({ value: supplier.id, label: supplier.displayName, keywords: [supplier.supplierCode] }))}
              placeholder={t('admin.upstream.account.form.selectSupplier')}
              searchPlaceholder={t('admin.upstream.account.form.supplierSearch')}
              emptyText={t('admin.upstream.account.form.supplierEmpty')}
            />
          </RowField>
          <RowField className="md:col-span-2" label={t('admin.upstream.account.form.defaultBaseUrl')}>
            <div className="min-w-0">
              <input name="defaultBaseUrl" className={inputClass} placeholder={selectedSupplier?.defaultBaseUrl ?? 'https://api.example.com/v1'} value={defaultBaseUrl} onChange={(event) => setDefaultBaseUrl(event.currentTarget.value)} />
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{t('admin.upstream.account.form.defaultBaseUrlHint')}</p>
            </div>
          </RowField>
          <div className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3 dark:border-white/10 dark:bg-white/[0.025] md:col-span-2">
            <div>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{t('admin.upstream.account.form.protocols.title')}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{t('admin.upstream.account.form.protocols.description')}</p>
            </div>
            {protocolRows.length === 0 ? <p className="text-xs text-slate-500 dark:text-slate-400">{t('admin.upstream.account.form.protocols.none')}</p> : protocolRows.map((row) => (
              <div key={row.protocolCode} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
                <input type="checkbox" aria-label={t('admin.upstream.account.form.protocols.override')} checked={row.enabled} onChange={(event) => setProtocolOverride(row.protocolCode, event.currentTarget.checked)} className="h-4 w-4 accent-lobster-600" />
                <div className="min-w-0">
                  <span className="mb-0.5 block text-xs font-medium text-slate-600 dark:text-slate-300">{row.protocolCode}</span>
                  <input className={inputClass} value={row.baseUrl} disabled={!row.enabled} onChange={(event) => setProtocolOverrideBaseUrl(row.protocolCode, event.currentTarget.value)} placeholder="https://api.example.com/v1" />
                </div>
              </div>
            ))}
            {protocolUrlError ? <p className="text-xs text-red-500">{t('admin.upstream.account.form.protocols.baseUrlRequired')}</p> : null}
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{t('admin.upstream.account.form.baseUrlPriority.hint')}</p>
          </div>
          {/* 编辑模式且账号供应商不在列表中（无法展示协议行）时提交空串，
              更新请求据此省略 protocols 字段（缺省=保持），避免意外清除既有协议覆盖 */}
          <input type="hidden" name="protocols" value={account && !selectedSupplier ? '' : JSON.stringify(enabledProtocolConfigs(protocolOverrides))} />
          {mode !== 'create' ? <RowField className="md:col-span-2" label={t('admin.upstream.account.form.preferredBaseUrl')}><div className="min-w-0"><select name="preferredEndpointId" className={selectClass} value={preferredEndpointId} onChange={(event) => setPreferredEndpointId(event.currentTarget.value)}><option value="">{t('admin.upstream.account.form.automatic')}</option>{endpoints.filter((endpoint) => endpoint.status === 1).map((endpoint) => <option key={endpoint.id} value={endpoint.id}>{endpoint.endpointName} ({endpoint.baseUrl})</option>)}</select>{preferredEndpointStale ? <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">{t('admin.upstream.account.errors.preferredEndpointStale')}</p> : null}</div></RowField> : null}
          <RowField label={t('admin.upstream.account.form.authMethod')} required>
            <div className="min-w-0">
              <select name="authMethodCode" className={selectClass} value={authMethodCode} onChange={(event) => setAuthMethodCode(event.currentTarget.value)} required disabled={authMethods.length === 0}><option value="">{t('admin.upstream.account.form.selectMethod')}</option>{authMethods.map((method) => <option key={method.id} value={method.authMethodCode}>{method.authMethodName}</option>)}</select>
              {authMethods.length === 0 ? (
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-xs text-amber-600 dark:text-amber-400">{t('admin.upstream.account.errors.authMethodMissing')}</span>
                  <button type="button" className="text-xs font-medium text-lobster-600 hover:underline dark:text-lobster-400" onClick={() => void seedDefaultAuthMethod()} disabled={seedingAuth}>{t('admin.upstream.account.actions.seedAuthMethod')}</button>
                </div>
              ) : null}
              {authError ? <p className="mt-1 text-xs text-red-500">{authError}</p> : null}
            </div>
          </RowField>
          {showApiKeyInput ? (
            <RowField label={t('admin.upstream.account.form.apiKey')} required={!isEdit}>
              <div className="min-w-0">
                <div className="relative min-w-0 flex-1">
                  <input
                    name="apiKey"
                    type={showApiKey ? 'text' : 'password'}
                    autoComplete="new-password"
                    className={`${inputClass} pr-10`}
                    value={apiKeyInput}
                    onChange={(event) => setApiKeyInput(event.currentTarget.value)}
                    placeholder={isEdit ? t('admin.upstream.account.form.apiKeyRotatePlaceholder') : t('admin.upstream.account.form.apiKeyPlaceholder')}
                    required={!isEdit}
                  />
                  <button
                    type="button"
                    title={showApiKey ? t('admin.upstream.account.form.hideApiKey') : t('admin.upstream.account.form.showApiKey')}
                    aria-label={showApiKey ? t('admin.upstream.account.form.hideApiKey') : t('admin.upstream.account.form.showApiKey')}
                    className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:cursor-wait disabled:opacity-50 dark:text-slate-500 dark:hover:bg-white/10 dark:hover:text-slate-200"
                    onClick={() => void toggleApiKeyVisibility()}
                    disabled={apiKeyRevealLoading}
                  >
                    {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {apiKeyRevealError ? <p className="mt-1 text-xs text-red-500">{apiKeyRevealError}</p> : null}
              </div>
            </RowField>
          ) : null}
          {!isEdit ? <RowField className="md:col-span-2" label={t('admin.upstream.account.form.accountGroup')} required>
            <div className="min-w-0">
              <AccountGroupMultiSelect
                groups={groups}
                value={groupIds}
                onChange={(next) => { setGroupIds(next); setGroupMissing(false); }}
                placeholder={t('admin.upstream.account.form.selectGroup')}
                searchPlaceholder={t('admin.upstream.account.form.groupSearch')}
                emptyText={t('admin.upstream.account.form.groupEmpty')}
                invalid={groupMissing}
              />
              {groupMissing ? <p className="mt-1 text-xs text-red-500">{t('admin.upstream.account.errors.groupRequired')}</p> : null}
            </div>
          </RowField> : null}
          <RowField label={t('admin.upstream.account.form.contractCostMultiplier')} required><input name="contractCostMultiplier" type="number" min="0" step="0.000001" className={inputClass} defaultValue={formatDecimalDisplay(account?.contractCostMultiplier, '1')} required /></RowField>
          <RowField label={t('admin.upstream.account.form.quotaLimit')}><input name="quotaLimit" type="number" min="0" step="0.000001" className={inputClass} defaultValue={formatDecimalDisplay(account?.quotaLimit, '')} /></RowField>
          <RowField label={t('admin.upstream.account.form.rpmLimit')}><input name="rpmLimit" type="number" min="0" step="1" className={inputClass} defaultValue={account?.rpmLimit ?? ''} /></RowField>
          <RowField label={t('admin.upstream.account.form.timeoutMs')}><input name="timeoutMs" type="number" min="100" max="600000" className={inputClass} defaultValue={account?.timeoutMs ?? 120000} /></RowField>
          <RowField label={t('admin.upstream.common.fields.status')}><select name="status" className={selectClass} defaultValue={account?.status ?? 1}><option value="1">{t('common.status.active')}</option><option value="0">{t('common.status.disabled')}</option></select></RowField>
          <RowField className="md:col-span-2" label={t('admin.upstream.account.form.mockEnabled')}>
            <label className="flex items-start gap-2 text-sm text-slate-600 dark:text-slate-300">
              <input type="checkbox" name="mockEnabled" defaultChecked={account?.mockEnabled ?? false} className="mt-0.5 h-4 w-4 shrink-0 accent-lobster-600" />
              <span className="leading-relaxed">{t('admin.upstream.account.form.mockEnabledHint')}</span>
            </label>
          </RowField>
        </div>
        <div className="flex min-h-0 flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-white/10 dark:bg-white/[0.025]">
          <div className="mb-1">
            <p className="text-sm font-bold text-slate-900 dark:text-white">{t('admin.upstream.account.form.resources.title')}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{t('admin.upstream.account.form.resources.description')}</p>
          </div>
          {catalog ? (
            <ResourcePicker
              resources={catalog.resources}
              resourceGroups={catalog.resourceGroups}
              selection={selection}
              onChange={(next) => { setSelection(next); setResourcesDirty(true); }}
              flat
              wide
              className="flex min-h-0 flex-1 flex-col"
              listClassName="min-h-0 max-h-72 flex-1 lg:max-h-none"
            />
          ) : resourcesLoading ? (
            <p className="rounded-md border border-slate-200 p-4 text-center text-sm text-slate-500 dark:border-white/10">{t('admin.upstream.common.status.loading')}</p>
          ) : (
            <p className="rounded-md border border-slate-200 p-4 text-center text-sm text-slate-500 dark:border-white/10">{t('admin.upstream.common.errors.operationFailed')}</p>
          )}
        </div>
      </div>
    </Modal>
  );
}

function AccountGroupsModal({
  account,
  groups,
  groupsTruncated = false,
  onSaved,
  onClose,
}: {
  account: UpstreamAccount;
  groups: UpstreamAccountGroup[];
  groupsTruncated?: boolean;
  onSaved: () => Promise<void> | void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const initialMemberIds = normalizeAccountGroupIds(groups, account.groupIds);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set(initialMemberIds));
  const [initialIds] = useState<Set<string>>(() => new Set(initialMemberIds));
  const [query, setQuery] = useState('');
  const [multiplierValue, setMultiplierValue] = useState('');
  const [multiplierRange, setMultiplierRange] = useState<MultiplierRangeValue>(EMPTY_MULTIPLIER_RANGE);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolveDisplayName = useCallback(
    (group: UpstreamAccountGroup) => resolveGroupDisplayName(group, i18n.language),
    [i18n.language],
  );
  const multiplierOptions = useMemo(
    () => buildDecimalFacetOptions(groups, (group) => group.saleMultiplier),
    [groups],
  );
  const visibleGroups = useMemo(
    () => filterAccountGroups(groups, {
      query,
      displayName: resolveDisplayName,
      multiplierValue,
      multiplierRange,
    }),
    [groups, query, resolveDisplayName, multiplierValue, multiplierRange],
  );
  const visibleIds = useMemo(() => visibleGroups.map((group) => group.id), [visibleGroups]);
  const selectionSummary = useMemo(
    () => summarizeAccountGroupSelection(selectedIds, visibleIds),
    [selectedIds, visibleIds],
  );
  const filtersActive = query.trim() !== '' || multiplierValue !== '' || hasMultiplierFilter(multiplierRange);

  const toggle = (groupId: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  const toggleAllVisible = () => {
    setSelectedIds((current) => setVisibleAccountGroupsSelected(
      current,
      visibleIds,
      !summarizeAccountGroupSelection(current, visibleIds).allSelected,
    ));
  };

  // 精确倍率与区间过滤互斥：选择倍率时清空区间，输入区间时清空精确倍率，避免叠加导致空结果。
  const changeMultiplierValue = (next: string) => {
    setMultiplierValue(next);
    if (next !== '') setMultiplierRange(EMPTY_MULTIPLIER_RANGE);
  };

  const changeMultiplierRange = (next: MultiplierRangeValue) => {
    setMultiplierRange(next);
    if (hasMultiplierFilter(next)) setMultiplierValue('');
  };

  const clearFilters = () => {
    setQuery('');
    setMultiplierValue('');
    setMultiplierRange(EMPTY_MULTIPLIER_RANGE);
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      for (const group of groups) {
        const wasMember = initialIds.has(group.id);
        const willBeMember = selectedIds.has(group.id);
        if (wasMember === willBeMember) continue;
        await syncAccountGroupMembership(account.id, group, willBeMember);
      }
      await onSaved();
      onClose();
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={t('admin.upstream.account.groups.manageTitle')}
      description={t('admin.upstream.account.groups.manageDescription', { name: account.accountName })}
      busy={saving}
      submitLabel={t('admin.upstream.account.groups.manageSave')}
      onSubmit={(event) => void save(event)}
      onClose={onClose}
    >
      <div className="grid gap-3">
        <InlineError message={error} />
        <p className="text-xs text-slate-500 dark:text-slate-400">{t('admin.upstream.account.groups.manageHint')}</p>
        {groups.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">{t('admin.upstream.account.groups.manageEmpty')}</p>
        ) : (
          <>
            <div className="grid gap-2.5 rounded-md border border-slate-200 bg-slate-50/60 p-3 dark:border-white/10 dark:bg-white/[0.03]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.currentTarget.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') event.preventDefault();
                  }}
                  placeholder={t('admin.upstream.account.groups.manageSearchPlaceholder')}
                  aria-label={t('admin.upstream.account.groups.manageSearchPlaceholder')}
                  className="h-9 w-full rounded-md border border-slate-300 bg-white pl-8 pr-8 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-lobster-500 focus:ring-2 focus:ring-lobster-500/15 dark:border-white/10 dark:bg-white/5 dark:text-white"
                />
                {query.trim() !== '' ? (
                  <button
                    type="button"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 transition-colors hover:text-slate-600 dark:hover:text-slate-200"
                    onClick={() => setQuery('')}
                    title={t('common.actions.clear')}
                    aria-label={t('common.actions.clear')}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
              <MultiplierValueFilter
                options={multiplierOptions}
                value={multiplierValue}
                onChange={changeMultiplierValue}
              />
              <MultiplierRangeFilter value={multiplierRange} onChange={changeMultiplierRange} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                <input
                  ref={(node) => {
                    if (node) node.indeterminate = selectionSummary.partiallySelected;
                  }}
                  type="checkbox"
                  className="h-4 w-4 shrink-0 accent-lobster-600"
                  checked={selectionSummary.allSelected}
                  disabled={visibleGroups.length === 0}
                  onChange={toggleAllVisible}
                />
                <span>{t('admin.upstream.account.groups.manageSelectAll')}</span>
                <span className="text-xs font-normal text-slate-400">
                  {t('admin.upstream.account.groups.manageVisibleCount', {
                    shown: visibleGroups.length,
                    total: groups.length,
                  })}
                </span>
              </label>
              <div className="flex items-center gap-3">
                {filtersActive ? (
                  <button
                    type="button"
                    className="text-xs font-medium text-lobster-600 hover:underline dark:text-lobster-400"
                    onClick={clearFilters}
                  >
                    {t('admin.upstream.account.groups.manageClearFilters')}
                  </button>
                ) : null}
                {selectedIds.size > 0 ? (
                  <button
                    type="button"
                    className="text-xs font-medium text-lobster-600 hover:underline dark:text-lobster-400"
                    onClick={() => setSelectedIds(new Set())}
                  >
                    {t('admin.upstream.account.groups.manageClearSelection')}
                  </button>
                ) : null}
              </div>
            </div>
            {visibleGroups.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">{t('admin.upstream.accountGroup.filter.empty')}</p>
            ) : (
              <div className="grid max-h-80 gap-2 overflow-y-auto pr-1">
                {visibleGroups.map((group) => {
                  const checked = selectedIds.has(group.id);
                  return (
                    <label
                      key={group.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2 transition-colors ${checked ? 'border-lobster-200 bg-lobster-50/60 dark:border-lobster-500/30 dark:bg-lobster-500/10' : 'border-slate-200 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5'}`}
                    >
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 shrink-0 accent-lobster-600"
                        checked={checked}
                        onChange={() => toggle(group.id)}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium text-slate-900 dark:text-white">{resolveDisplayName(group)}</span>
                          <span className="shrink-0 font-mono text-xs text-slate-500">×{formatDecimalDisplay(group.saleMultiplier)}</span>
                        </span>
                        <span className="block truncate font-mono text-xs text-slate-400">{group.groupCode}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </>
        )}
        {groupsTruncated ? (
          <p className="text-xs text-amber-600 dark:text-amber-400">{t('admin.upstream.account.groups.manageTruncated')}</p>
        ) : null}
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t('admin.upstream.account.groups.selectedCount', { count: selectedIds.size })}
        </p>
      </div>
    </Modal>
  );
}

function AccountMoveModal({
  account,
  groups,
  groupsTruncated = false,
  onCompleted,
  onClose,
}: {
  account: UpstreamAccount;
  groups: UpstreamAccountGroup[];
  groupsTruncated?: boolean;
  onCompleted: (message: string) => Promise<void> | void;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const currentGroupIds = new Set(normalizeAccountGroupIds(groups, account.groupIds));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentGroupNames = groups
    .filter((group) => currentGroupIds.has(group.id))
    .map((group) => resolveGroupDisplayName(group, i18n.language));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const targetGroup = groups.find((group) => group.id === selectedGroupId);
    if (!targetGroup) {
      setError(t('admin.upstream.account.transfer.selectGroup'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      for (const group of groups) {
        const shouldBeMember = group.id === targetGroup.id;
        if (currentGroupIds.has(group.id) === shouldBeMember) continue;
        await syncAccountGroupMembership(account.id, group, shouldBeMember);
      }
      await onCompleted(t('admin.upstream.account.transfer.moveSuccess', {
        name: account.accountName,
        group: resolveGroupDisplayName(targetGroup, i18n.language),
      }));
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={t('admin.upstream.account.transfer.moveTitle')}
      description={t('admin.upstream.account.transfer.moveDescription', { name: account.accountName })}
      busy={saving}
      submitLabel={t('admin.upstream.account.transfer.moveSave')}
      onSubmit={(event) => void submit(event)}
      onClose={onClose}
    >
      <div className="grid gap-3">
        <InlineError message={error} />
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {currentGroupNames.length > 0
            ? t('admin.upstream.account.transfer.currentGroups', {
              groups: currentGroupNames.join(i18n.language.toLowerCase().startsWith('zh') ? '、' : ', '),
            })
            : t('admin.upstream.account.transfer.noCurrentGroups')}
        </p>
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {t('admin.upstream.account.transfer.moveHint')}
        </p>
        {groups.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">{t('admin.upstream.account.groups.manageEmpty')}</p>
        ) : (
          <fieldset className="grid max-h-80 gap-2 overflow-y-auto pr-1">
            <legend className="sr-only">{t('admin.upstream.account.transfer.targetGroup')}</legend>
            {groups.map((group) => {
              const checked = selectedGroupId === group.id;
              const current = currentGroupIds.has(group.id);
              return (
                <label
                  key={group.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2 transition-colors ${checked ? 'border-lobster-200 bg-lobster-50/60 dark:border-lobster-500/30 dark:bg-lobster-500/10' : 'border-slate-200 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/5'}`}
                >
                  <input
                    type="radio"
                    name="targetGroup"
                    className="mt-0.5 h-4 w-4 shrink-0 accent-lobster-600"
                    checked={checked}
                    onChange={() => setSelectedGroupId(group.id)}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-medium text-slate-900 dark:text-white">{resolveGroupDisplayName(group, i18n.language)}</span>
                        {current ? (
                          <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-white/10 dark:text-slate-300">
                            {t('admin.upstream.account.transfer.currentBadge')}
                          </span>
                        ) : null}
                      </span>
                      <span className="shrink-0 font-mono text-xs text-slate-500">×{formatDecimalDisplay(group.saleMultiplier)}</span>
                    </span>
                    <span className="block truncate font-mono text-xs text-slate-400">{group.groupCode}</span>
                  </span>
                </label>
              );
            })}
          </fieldset>
        )}
        {groupsTruncated ? (
          <p className="text-xs text-amber-600 dark:text-amber-400">{t('admin.upstream.account.groups.manageTruncated')}</p>
        ) : null}
      </div>
    </Modal>
  );
}

function AccountCredentials({
  account,
  supplier,
  focusSection = 'credentials',
  autoVerify = false,
  onAccountChanged,
  onClose,
}: {
  account: UpstreamAccount;
  supplier: UpstreamSupplier | null;
  focusSection?: 'credentials' | 'resources' | 'verification';
  autoVerify?: boolean;
  onAccountChanged: (account: UpstreamAccount) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [credentials, setCredentials] = useState<UpstreamAccountCredential[]>([]);
  const [endpoints, setEndpoints] = useState<UpstreamSupplierEndpoint[]>([]);
  const [resources, setResources] = useState<UpstreamResourceEntitlementInput[]>([]);
  const [catalog, setCatalog] = useState<UpstreamResourceCatalogResponse | null>(null);
  const [resourcePickerOpen, setResourcePickerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [resourcesBusy, setResourcesBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [verification, setVerification] = useState<UpstreamAccountVerification | null>(null);
  const [credentialId, setCredentialId] = useState('');
  const [endpointId, setEndpointId] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const autoVerifyAttempted = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextCredentials, nextEndpoints, nextResources, nextCatalog] = await Promise.all([
        upstreamService.accounts.listCredentials(account.id, { page: 1, pageSize: 200 }),
        upstreamService.suppliers.listEndpoints(account.supplierId),
        upstreamService.accounts.listResources(account.id),
        upstreamService.fetchResourceCatalog(),
      ]);
      setCredentials(nextCredentials);
      setEndpoints(nextEndpoints);
      setResources(nextResources.map(({ resourceCode, resourceGroupCode, grantType, priority, status }) => ({ resourceCode, resourceGroupCode, grantType, priority, status })));
      setCatalog(nextCatalog);
      setCredentialId((current) => current || nextCredentials[0]?.id || '');
      setEndpointId((current) => current || account.preferredEndpointId || nextEndpoints[0]?.id || '');
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setLoading(false);
    }
  }, [account.id, account.preferredEndpointId, account.supplierId, t]);

  useEffect(() => { void load(); }, [load]);

  const createCredential = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const form = new FormData(event.currentTarget);
      await upstreamService.accounts.createCredential(account.id, {
        credentialName: required(form, 'credentialName', t('admin.upstream.account.credentials.name'), t),
        secret: required(form, 'secret', t('admin.upstream.account.credentials.secret'), t),
        expiresAt: optional(form, 'expiresAt'),
        priority: numeric(form, 'priority', 100),
      });
      setCreateOpen(false);
      await load();
      onAccountChanged(await upstreamService.accounts.retrieve(account.id));
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setBusy(false);
    }
  };

  const deleteCredential = async (id: string) => {
    const target = credentials.find((credential) => credential.id === id);
    // 后端的 DELETE 实际是“停用”（is_active/status 置 0），且当前没有重新启用入口；
    // 误点会把账号再次变成“无可用凭证”，所以必须先确认。
    if (!window.confirm(t('admin.upstream.account.credentials.deactivateConfirm', { name: target?.credentialName ?? id }))) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await upstreamService.accounts.deleteCredential(account.id, id);
      await load();
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setBusy(false);
    }
  };

  const reactivateCredential = async (credential: UpstreamAccountCredential) => {
    // 后端没有 activate 端点（DELETE 只是停用）；用同一密钥创建一条新凭证
    // 等价于重新启用，同时保留原凭证行作为审计记录。
    if (!window.confirm(t('admin.upstream.account.credentials.reactivateConfirm', { name: credential.credentialName }))) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      // 服务端重激活在后端内部克隆密钥，明文不经浏览器。
      await upstreamService.accounts.reactivateCredential(account.id, credential.id, {
        credentialName: t('admin.upstream.account.credentials.reactivatedName'),
        priority: credential.priority ?? 100,
      });
      await load();
      onAccountChanged(await upstreamService.accounts.retrieve(account.id));
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setBusy(false);
    }
  };

  const verify = useCallback(async () => {
    setBusy(true);
    setError(null);
    setVerification(null);
    try {
      setVerification(await upstreamService.accounts.verify(account.id, {
        credentialId: credentialId || undefined,
        endpointId: endpointId || undefined,
        timeoutMs: account.timeoutMs ?? undefined,
      }));
      onAccountChanged(await upstreamService.accounts.retrieve(account.id));
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setBusy(false);
    }
  }, [account.id, account.timeoutMs, credentialId, endpointId, onAccountChanged, t]);

  useEffect(() => {
    if (loading) return;
    const sectionId = focusSection === 'resources'
      ? 'account-resources-section'
      : focusSection === 'verification'
        ? 'account-verification-section'
        : 'account-credentials-section';
    const section = document.getElementById(sectionId);
    if (section && typeof section.scrollIntoView === 'function') {
      section.scrollIntoView({ block: 'start' });
    }
  }, [focusSection, loading]);

  useEffect(() => {
    if (!autoVerify || loading || autoVerifyAttempted.current) return;
    autoVerifyAttempted.current = true;
    if (credentials.some((credential) => credential.status === 1 && credential.isActive)) {
      void verify();
    }
  }, [autoVerify, credentials, loading, verify]);

  const resourceSelection: ResourceSelection = toSelection(resources);
  const setResourceSelection = (next: ResourceSelection) => {
    setResources(toEntitlements(next));
  };
  const removeResource = (index: number) => {
    setResources((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };
  const resourceLabel = (item: UpstreamResourceEntitlementInput) => {
    const code = item.resourceCode ?? item.resourceGroupCode ?? '';
    const resource = catalog?.resources.find((entry) => entry.resourceCode === code);
    const group = catalog?.resourceGroups.find((entry) => entry.groupCode === code);
    return resource?.displayName ?? group?.groupName ?? code;
  };

  const saveResources = async () => {
    setResourcesBusy(true);
    setError(null);
    try {
      const items = toEntitlements(resourceSelection);
      await upstreamService.accounts.replaceResources(account, { items });
      setResources(items);
      setResourcePickerOpen(false);
      onAccountChanged(await upstreamService.accounts.retrieve(account.id));
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setResourcesBusy(false);
    }
  };

  return (
    <SidePanel title={account.accountName} subtitle={`${supplier?.displayName ?? account.supplierCode} / ${account.authMethodCode}`} onClose={onClose}>
      <div className="grid gap-6">
        <InlineError message={error} />
        {!loading && account.status === 1
          && !credentials.some((credential) => credential.status === 1 && credential.isActive)
          ? <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">{t('admin.upstream.account.credentials.missingActiveWarning')}</div>
          : null}
        <div id="account-credentials-section" className="scroll-mt-4">
        <Section title={t('admin.upstream.account.credentials.title')} action={<button type="button" className={secondaryButtonClass} onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" />{t('admin.upstream.account.credentials.add')}</button>}>
          <div className="grid gap-2">
            {credentials.map((credential) => (
              <div key={credential.id} className="flex items-center justify-between gap-3 rounded-md border border-slate-200 px-3 py-2 dark:border-white/10">
                <div className="min-w-0"><span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">{credential.credentialName}</span><span className="block truncate font-mono text-xs text-slate-500">{credential.maskedLabel ?? credential.credentialVersion}</span></div>
                <div className="flex items-center gap-2"><StatusBadge status={credential.status} />{credential.status !== 1 ? <button type="button" className={secondaryButtonClass} onClick={() => void reactivateCredential(credential)} disabled={busy} title={t('admin.upstream.account.credentials.reactivate')}><RotateCcw className="h-4 w-4" /></button> : null}<button type="button" className={dangerButtonClass} onClick={() => void deleteCredential(credential.id)} disabled={busy}><Trash2 className="h-4 w-4" /></button></div>
              </div>
            ))}
            {!loading && credentials.length === 0 ? <p className="py-6 text-center text-sm text-slate-500">{t('admin.upstream.account.credentials.empty')}</p> : null}
          </div>
        </Section>
        </div>
        <div id="account-resources-section" className="scroll-mt-4">
        <Section title={t('admin.upstream.account.resources.title')} action={<button type="button" className={secondaryButtonClass} onClick={() => setResourcePickerOpen((current) => !current)}><Plus className="h-4 w-4" />{t('admin.upstream.account.resources.add')}</button>}>
          <div className="grid gap-3">
            {resourcePickerOpen && catalog ? (
              <ResourcePicker resources={catalog.resources} resourceGroups={catalog.resourceGroups} selection={resourceSelection} onChange={setResourceSelection} />
            ) : null}
            {resources.length === 0 && !resourcePickerOpen ? <p className="py-6 text-center text-sm text-slate-500">{t('admin.upstream.account.resources.empty')}</p> : null}
            <div className="flex flex-wrap gap-2">
              {resources.map((resource, index) => (
                <span key={`${resource.resourceCode ?? resource.resourceGroupCode}-${index}`} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 py-1 pl-2.5 pr-1.5 dark:border-white/10 dark:bg-white/5">
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-medium text-slate-700 dark:text-slate-200">{resourceLabel(resource)}</span>
                    <span className="block truncate font-mono text-[10px] text-slate-400">{resource.resourceCode ?? resource.resourceGroupCode}</span>
                  </span>
                  <button type="button" title={t('common.actions.delete')} className="rounded-full p-0.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-300" onClick={() => removeResource(index)}><Trash2 className="h-3 w-3" /></button>
                </span>
              ))}
            </div>
            <button type="button" className={primaryButtonClass} disabled={resourcesBusy} onClick={() => void saveResources()}>{t('admin.upstream.account.resources.save')}</button>
          </div>
        </Section>
        </div>
        <div id="account-verification-section" className="scroll-mt-4">
        <Section title={t('admin.upstream.account.verification.title')}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('admin.upstream.account.verification.credential')}><select className={selectClass} value={credentialId} onChange={(event) => setCredentialId(event.currentTarget.value)}><option value="">{t('admin.upstream.account.form.automatic')}</option>{credentials.map((credential) => <option key={credential.id} value={credential.id}>{credential.credentialName}</option>)}</select></Field>
            <Field label={t('admin.upstream.common.fields.baseUrl')}><select className={selectClass} value={endpointId} onChange={(event) => setEndpointId(event.currentTarget.value)}><option value="">{t('admin.upstream.account.form.automatic')}</option>{endpoints.map((endpoint) => <option key={endpoint.id} value={endpoint.id}>{endpoint.endpointName}</option>)}</select></Field>
            <button type="button" className={`${primaryButtonClass} sm:col-span-2`} onClick={() => void verify()} disabled={busy || credentials.length === 0}>{t('admin.upstream.account.verification.verify')}</button>
            {verification ? <div className={`flex items-start gap-2 rounded-md border px-3 py-3 text-sm sm:col-span-2 ${verification.success ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200' : 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-200'}`}>{verification.success ? <CheckCircle2 className="h-5 w-5 shrink-0" /> : <XCircle className="h-5 w-5 shrink-0" />}<div><span className="font-semibold">{verification.message}</span><span className="block text-xs opacity-80">{t('admin.upstream.account.verification.resultMeta', { status: verification.statusCode ?? '-', latency: verification.latencyMs })}</span></div></div> : null}
          </div>
        </Section>
        </div>
      </div>
      {createOpen ? <Modal title={t('admin.upstream.account.credentials.createTitle')} busy={busy} submitLabel={t('admin.upstream.account.credentials.store')} onSubmit={createCredential} onClose={() => setCreateOpen(false)}><div className="grid gap-4"><Field label={t('admin.upstream.account.credentials.name')} required><input name="credentialName" className={inputClass} required /></Field><Field label={t('admin.upstream.account.credentials.secret')} required hint={t('admin.upstream.account.credentials.secretHint')}><div className="relative"><input name="secret" type={showSecret ? 'text' : 'password'} autoComplete="new-password" className={`${inputClass} pr-10`} required /><button type="button" title={showSecret ? t('admin.upstream.account.credentials.hideSecret') : t('admin.upstream.account.credentials.showSecret')} aria-label={showSecret ? t('admin.upstream.account.credentials.hideSecret') : t('admin.upstream.account.credentials.showSecret')} className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-white/10 dark:hover:text-slate-200" onClick={() => setShowSecret((current) => !current)}>{showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></Field><div className="grid gap-4 sm:grid-cols-2"><Field label={t('admin.upstream.common.fields.priority')}><input name="priority" type="number" min="0" className={inputClass} defaultValue="100" /></Field><Field label={t('admin.upstream.account.credentials.expiresAt')}><input name="expiresAt" type="datetime-local" className={inputClass} /></Field></div></div></Modal> : null}
    </SidePanel>
  );
}

function createAccountInput(form: FormData, t: TranslationFunction): CreateUpstreamAccountRequest {
  const apiKey = optional(form, 'apiKey');
  const defaultBaseUrl = optional(form, 'defaultBaseUrl');
  // 复制模式会显示首选端点选择；普通新建不渲染该字段，optional 返回 null
  const preferredEndpointId = optional(form, 'preferredEndpointId');
  const protocols = parseProtocolConfigs(form);
  return {
    accountName: required(form, 'accountName', t('admin.upstream.account.form.accountName'), t),
    supplierId: required(form, 'supplierId', t('admin.upstream.account.form.supplier'), t),
    authMethodCode: required(form, 'authMethodCode', t('admin.upstream.account.form.authMethod'), t),
    contractCostMultiplier: required(form, 'contractCostMultiplier', t('admin.upstream.account.form.contractCostMultiplier'), t),
    quotaLimit: optional(form, 'quotaLimit'),
    rpmLimit: optional(form, 'rpmLimit'),
    timeoutMs: numeric(form, 'timeoutMs', 120000, t('admin.upstream.account.form.timeoutMs'), t),
    status: numeric(form, 'status', 1),
    mockEnabled: form.get('mockEnabled') === 'on',
    ...(defaultBaseUrl ? { defaultBaseUrl } : {}),
    ...(preferredEndpointId ? { preferredEndpointId } : {}),
    ...(protocols.length > 0 ? { protocols } : {}),
    ...(apiKey ? { apiKey } : {}),
  };
}

function updateAccountInput(form: FormData, t: TranslationFunction): UpdateUpstreamAccountRequest {
  // protocols 字段为空串 = 协议区不可用（账号供应商不在列表中），省略字段（缺省=保持），
  // 避免意外清除既有协议覆盖；非空 JSON（含 '[]'）按正常更新语义提交
  const protocolsRaw = String(form.get('protocols') ?? '').trim();
  const protocols = protocolsRaw ? parseProtocolConfigs(form) : undefined;
  return {
    accountName: required(form, 'accountName', t('admin.upstream.account.form.accountName'), t),
    supplierId: required(form, 'supplierId', t('admin.upstream.account.form.supplier'), t),
    authMethodCode: required(form, 'authMethodCode', t('admin.upstream.account.form.authMethod'), t),
    preferredEndpointId: optional(form, 'preferredEndpointId'),
    // 更新语义：空串 = 清除账号默认地址（继承供应商）；空数组 = 清除协议覆盖（继承供应商）
    defaultBaseUrl: optional(form, 'defaultBaseUrl') ?? '',
    ...(protocols !== undefined ? { protocols } : {}),
    contractCostMultiplier: required(form, 'contractCostMultiplier', t('admin.upstream.account.form.contractCostMultiplier'), t),
    quotaLimit: optional(form, 'quotaLimit'),
    rpmLimit: optional(form, 'rpmLimit'),
    timeoutMs: numeric(form, 'timeoutMs', 120000, t('admin.upstream.account.form.timeoutMs'), t),
    status: numeric(form, 'status', 1),
    mockEnabled: form.get('mockEnabled') === 'on',
  };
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
