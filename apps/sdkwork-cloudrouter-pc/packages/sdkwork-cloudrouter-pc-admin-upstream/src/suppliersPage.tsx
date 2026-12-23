import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Building2, Check, CheckCircle2, ChevronDown, ExternalLink, Loader2, Plus, RefreshCw, Share2, Sparkles, Trash2, X } from 'lucide-react';
import { AdminTableShell, ConfirmDialog } from '@sdkwork/cloudroutes-pc-commons';
import { SdkworkSearchableSelect } from '@sdkwork/appbase-pc-react';
import { useTranslation } from 'react-i18next';
import type {
  CreateUpstreamSupplierRequest,
  LlmProtocolConfig,
  UpstreamResourceCatalogResponse,
  UpstreamResourceEntitlementInput,
  UpstreamSupplier,
  UpstreamSupplierAuthMethodInput,
  UpstreamSupplierEndpointInput,
  UpstreamSupplierModelListEntry,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import { upstreamService } from './upstreamService';
import { isKnownLlmProtocol, LLM_PROTOCOLS, llmProtocolLabelKey, PROTOCOL_RESOURCE_GROUPS } from './llmProtocols';
import { resolveVendorBaseUrl, vendorAddressUnavailableReason, vendorDefaultBaseUrl, resolveVendorProtocolDefaultUrl, normalizeVendorRegion, vendorStandardBaseUrl, vendorSupportedProtocols } from './vendorProtocolCatalog';
import { emptyResourceSelection, ResourcePicker, toEntitlements, toSelection, type ResourceSelection } from './resourcePicker';
import { uniqueSupplierCopyName } from './supplierCopy';
import { formatRechargeMoney } from './supplierRechargeCopy';
import { SupplierRechargeDialog } from './supplierRechargeDialog';
import { SupplierRowActions } from './supplierRowActions';
import {
  dangerButtonClass,
  errorMessage,
  errorMessageI18n,
  InlineError,
  inputClass,
  ModelAccessListEditor,
  normalizeModelList,
  primaryButtonClass,
  SearchBox,
  secondaryButtonClass,
  selectClass,
  SidePanel,
  StatusBadge,
  TableState,
  textAreaClass,
  UpstreamPageShell,
} from './components';

type SupplierType = 'official' | 'relay';

/** 供应商抽屉模式：新建 / 编辑 / 复制（复制沿用来源内容，但提交时创建新供应商）。 */
type SupplierDrawerMode = 'create' | 'edit' | 'copy';

interface SupplierEditorState {
  mode: SupplierDrawerMode;
  /** 编辑或复制的来源供应商；新建时为 null。 */
  supplier: UpstreamSupplier | null;
  /** 可选：直接打开右侧指定页签（例如从行菜单进入模型访问策略）。 */
  initialRightTab?: 'groups' | 'resources' | 'modelBlacklist';
}

interface SupplierFormValues {
  supplierName: string;
  displayName: string;
  description: string;
  supplierType: SupplierType;
  defaultVendorCode: string | null;
  defaultBaseUrl: string;
  adapterCode: string;
  protocols: LlmProtocolConfig[];
  // 协议行（派生为 protocol-* 中转站）的官方 vendor 多选
  protocolVendors: Record<string, string[]>;
  authMethods: UpstreamSupplierAuthMethodInput[];
  modelBlacklist: UpstreamSupplierModelListEntry[];
  modelWhitelist: UpstreamSupplierModelListEntry[];
  websiteUrl: string;
  docsUrl: string;
  regionCode: string;
  environment: number;
  sortOrder: number;
  status: number;
  resources: UpstreamResourceEntitlementInput[];
  /** 复制来源供应商手动维护的非协议端点：仅复制新建时随主请求写入，编辑模式忽略。 */
  customEndpoints: UpstreamSupplierEndpointInput[];
}

export function UpstreamSupplierAdmin() {
  return (
    <UpstreamPageShell>
      <SupplierAdminPanel />
    </UpstreamPageShell>
  );
}

const emptyEndpoint = (): UpstreamSupplierEndpointInput => ({
  endpointCode: '',
  endpointName: '',
  baseUrl: '',
  environment: 1,
  priority: 100,
  routingWeight: 100,
  status: 1,
  vendorCodes: [],
});

const emptyAuthMethod = (): UpstreamSupplierAuthMethodInput => ({
  authMethodCode: 'api-key',
  authMethodName: 'API Key',
  authType: 'api_key',
  priority: 100,
  status: 1,
  configSchema: {},
  runtimeAuthConfig: {
    credentialTransport: 'bearer',
    credentialParameter: null,
    defaultHeaders: {},
  },
});

/**
 * 认证方式预设枚举：勾选即生成对应认证方式记录。
 * code 为固定枚举值（账号表单与运行时按 auth_method_code 关联，不可随意修改），
 * name 为存入数据库的规范名称（语言中立），labelKey 为界面展示文案。
 */
const AUTH_METHOD_PRESETS: readonly {
  code: string;
  name: string;
  labelKey: string;
  authType: UpstreamSupplierAuthMethodInput['authType'];
  runtimeAuthConfig: UpstreamSupplierAuthMethodInput['runtimeAuthConfig'];
}[] = [
  {
    code: 'api-key',
    name: 'API Key',
    labelKey: 'admin.upstream.supplier.auth.preset.apiKeyBearer',
    authType: 'api_key',
    runtimeAuthConfig: { credentialTransport: 'bearer', credentialParameter: null, defaultHeaders: {} },
  },
  {
    code: 'api-key-header',
    name: 'API Key (Header)',
    labelKey: 'admin.upstream.supplier.auth.preset.apiKeyHeader',
    authType: 'api_key',
    runtimeAuthConfig: { credentialTransport: 'header', credentialParameter: 'x-api-key', defaultHeaders: {} },
  },
  {
    code: 'bearer-token',
    name: 'Bearer Token',
    labelKey: 'admin.upstream.supplier.auth.preset.bearerToken',
    authType: 'bearer_token',
    runtimeAuthConfig: { credentialTransport: 'bearer', credentialParameter: null, defaultHeaders: {} },
  },
  {
    code: 'custom-header',
    name: 'Custom Header',
    labelKey: 'admin.upstream.supplier.auth.preset.customHeader',
    authType: 'custom',
    runtimeAuthConfig: { credentialTransport: 'header', credentialParameter: 'x-api-key', defaultHeaders: {} },
  },
  {
    code: 'query-key',
    name: 'Query Key',
    labelKey: 'admin.upstream.supplier.auth.preset.queryKey',
    authType: 'custom',
    runtimeAuthConfig: { credentialTransport: 'query', credentialParameter: 'key', defaultHeaders: {} },
  },
];

function SupplierTypeBadge({ type }: { type: SupplierType }) {
  const { t } = useTranslation();
  const official = type === 'official';
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-1 text-xs font-semibold ${official ? 'bg-lobster-50 text-lobster-700 dark:bg-lobster-500/10 dark:text-lobster-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'}`}>
      {official ? <Building2 className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
      {official ? t('admin.upstream.supplier.type.official') : t('admin.upstream.supplier.type.relay')}
    </span>
  );
}

export function SupplierAdminPanel() {
  const { t } = useTranslation();
  const [items, setItems] = useState<UpstreamSupplier[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | SupplierType>('all');
  const [catalog, setCatalog] = useState<UpstreamResourceCatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusPendingId, setStatusPendingId] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editor, setEditor] = useState<SupplierEditorState | null>(null);
  const [selected, setSelected] = useState<UpstreamSupplier | null>(null);
  const [capabilitySection, setCapabilitySection] = useState<'endpoints' | 'authMethods' | 'resources'>('endpoints');
  const [deleteTarget, setDeleteTarget] = useState<UpstreamSupplier | null>(null);
  const [rechargeTarget, setRechargeTarget] = useState<UpstreamSupplier | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page = await upstreamService.suppliers.list({ page: 1, pageSize: 200, q: appliedQuery || undefined });
      setItems(page.items);
      setTotalCount(Number(page.pageInfo?.totalItems ?? page.items.length));
      setSelected((current) => current ? page.items.find((item) => item.id === current.id) ?? null : null);
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setLoading(false);
    }
  }, [appliedQuery, t]);

  useEffect(() => { void load(); }, [load]);

  const loadCatalog = useCallback(async () => {
    if (catalog) return;
    try {
      const value = await upstreamService.fetchResourceCatalog();
      if (!value || !Array.isArray(value.resources) || !Array.isArray(value.resourceGroups)) {
        setError(t('admin.upstream.common.errors.operationFailed'));
        return;
      }
      setCatalog(value);
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    }
  }, [catalog, t]);

  useEffect(() => { void loadCatalog(); }, [loadCatalog]);

  const filteredItems = useMemo(() => {
    if (typeFilter === 'all') return items;
    return items.filter((item) => item.supplierType === typeFilter);
  }, [items, typeFilter]);

  const officialCount = useMemo(() => items.filter((item) => item.supplierType === 'official').length, [items]);
  const relayCount = useMemo(() => items.filter((item) => item.supplierType === 'relay').length, [items]);

  const submitSupplier = async (values: SupplierFormValues) => {
    setBusy(true);
    setError(null);
    try {
      const input: CreateUpstreamSupplierRequest = {
        supplierName: values.supplierName,
        displayName: values.displayName || null,
        description: values.description || null,
        supplierType: values.supplierType,
        defaultVendorCode: values.defaultVendorCode,
        defaultBaseUrl: values.defaultBaseUrl.trim() || null,
        adapterCode: values.adapterCode,
        protocols: values.protocols,
        modelBlacklist: normalizeModelList(values.modelBlacklist),
        modelWhitelist: normalizeModelList(values.modelWhitelist),
        websiteUrl: values.websiteUrl || null,
        docsUrl: values.docsUrl || null,
        regionCode: values.regionCode || null,
        environment: values.environment,
        sortOrder: values.sortOrder,
        status: values.status,
      };
      let supplier: UpstreamSupplier;
      // 仅编辑模式更新原记录；新建与复制都创建新供应商
      const editingSupplier = editor?.mode === 'edit' ? editor.supplier : null;
      if (editingSupplier) {
        supplier = await upstreamService.suppliers.update(editingSupplier, input);
      } else {
        supplier = await upstreamService.suppliers.create(input);
      }
      try {
        // 认证方式随表单全量保存（新建默认含 api-key 行；编辑覆盖原配置，与端点同步语义一致）
        await upstreamService.suppliers.replaceAuthMethods(supplier, { items: values.authMethods });
        // 嵌套替换会推进供应商版本：重新读取最新版本，避免下一次 If-Match 冲突
        supplier = await upstreamService.suppliers.retrieve(supplier.id);
      } catch (cause) {
        setEditor(null);
        setSelected(supplier);
        setError(t('admin.upstream.supplier.errors.authMethodsNotSaved'));
        await load();
        return;
      }
      try {
        // 每个协议行同步为一条 endpoint（protocolCode + baseUrl），供运行时路由使用；
        // 保留详情面板中手动添加的非协议端点（protocol-* 前缀由抽屉管理，避免全量替换时静默丢失）。
        // 新建（含复制）时原供应商尚无端点，复制带来的非协议端点随首次写入一起落库。
        const existingEndpoints = editingSupplier ? await upstreamService.suppliers.listEndpoints(supplier.id) : [];
        // 官方供应商的中转站自动绑定其自身 vendor（默认 vendor 为空时保留原值，由后端必填校验拦截）
        const officialVendorCodes = values.supplierType === 'official' && values.defaultVendorCode
          ? [values.defaultVendorCode as string]
          : null;
        const customEndpoints = (editingSupplier
          ? existingEndpoints.filter((endpoint) => !(endpoint.endpointCode ?? '').startsWith('protocol-'))
          : values.customEndpoints
        ).map(({ endpointCode, endpointName, baseUrl, protocolCode, regionCode, environment, priority, routingWeight, timeoutMs, status, vendorCodes }) => ({ endpointCode, endpointName, baseUrl, protocolCode, regionCode, environment, priority, routingWeight, timeoutMs, status, vendorCodes: officialVendorCodes ?? vendorCodes }));
        await upstreamService.suppliers.replaceEndpoints(supplier, {
          items: [
            ...values.protocols.map((protocol, index) => ({
              endpointCode: `protocol-${protocol.protocolCode}`,
              endpointName: protocol.protocolCode,
              baseUrl: protocol.baseUrl.trim(),
              protocolCode: protocol.protocolCode,
              environment: values.environment,
              priority: 100 + index,
              routingWeight: 100,
              status: values.status,
              vendorCodes: officialVendorCodes ?? (values.protocolVendors[protocol.protocolCode] ?? []),
            })),
            ...customEndpoints,
          ],
        });
        // 同上：重新读取最新版本后再进行下一次嵌套替换
        supplier = await upstreamService.suppliers.retrieve(supplier.id);
      } catch (cause) {
        setEditor(null);
        setSelected(supplier);
        setError(t('admin.upstream.supplier.errors.endpointsNotSaved'));
        await load();
        return;
      }
      if (values.resources.length > 0) {
        try {
          await upstreamService.suppliers.replaceResources(supplier, { items: values.resources });
        } catch (cause) {
          setEditor(null);
          setSelected(supplier);
          setError(t('admin.upstream.supplier.errors.resourcesNotSaved'));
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

  const deleteSupplier = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    setError(null);
    try {
      await upstreamService.suppliers.delete(deleteTarget);
      setDeleteTarget(null);
      setSelected((current) => current?.id === deleteTarget.id ? null : current);
      await load();
    } catch (cause) {
      // 供应商被活跃账号引用时后端返回 409 冲突：显示专门提示而非通用冲突文案
      const problem = (cause as { problem?: { code?: number | string } } | undefined)?.problem;
      setError(problem?.code === 40901
        ? t('admin.upstream.supplier.errors.deleteInUse')
        : errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setBusy(false);
    }
  };

  const updateSelected = (supplier: UpstreamSupplier) => {
    setItems((current) => current.map((item) => item.id === supplier.id ? supplier : item));
    setSelected((current) => current?.id === supplier.id ? supplier : current);
  };

  const openSupplierCapabilities = (
    supplier: UpstreamSupplier,
    section: 'endpoints' | 'authMethods' | 'resources' = 'endpoints',
  ) => {
    setCapabilitySection(section);
    setSelected(supplier);
  };

  const toggleSupplierStatus = async (supplier: UpstreamSupplier) => {
    if (busy || statusPendingId) return;
    setBusy(true);
    setStatusPendingId(supplier.id);
    setError(null);
    setNotice(null);
    try {
      const updated = await upstreamService.suppliers.update(supplier, {
        status: supplier.status === 1 ? 0 : 1,
      });
      updateSelected(updated);
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setBusy(false);
      setStatusPendingId(null);
    }
  };

  const initializeSuppliers = async () => {
    if (initializing || busy) return;
    setInitializing(true);
    setError(null);
    setNotice(null);
    try {
      const result = await upstreamService.suppliers.initialize();
      await load();
      setNotice(t('admin.upstream.supplier.initialize.success', {
        created: result.created,
        updated: result.updated,
        skipped: result.skipped,
      }));
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setInitializing(false);
    }
  };

  const typeFilterOptions: { value: 'all' | SupplierType; label: string }[] = [
    { value: 'all', label: t('admin.upstream.supplier.filter.all') },
    { value: 'official', label: t('admin.upstream.supplier.filter.official') },
    { value: 'relay', label: t('admin.upstream.supplier.filter.relay') },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {/* 工具栏：类型 tabs 固定在最左，其余控件（搜索 / 统计 / 刷新 / 新建）整体靠右 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" data-admin-upstream-toolbar>
        <div className="flex w-fit shrink-0 rounded-lg border border-slate-200 bg-white p-0.5 dark:border-white/10 dark:bg-[#171717]" data-admin-upstream-type-filter>
          {typeFilterOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setTypeFilter(option.value)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition ${typeFilter === option.value ? 'bg-lobster-600 text-white' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:justify-end">
          <div data-admin-upstream-search><SearchBox value={query} placeholder={t('admin.upstream.supplier.search.placeholder')} onChange={setQuery} onSubmit={setAppliedQuery} /></div>
          <div className="hidden items-center gap-2 text-xs text-slate-500 dark:text-slate-400 md:flex">
            <span className="inline-flex items-center gap-1"><Building2 className="h-3.5 w-3.5 text-lobster-500" />{t('admin.upstream.supplier.stats.official', { count: officialCount })}</span>
            <span className="text-slate-300 dark:text-slate-600">·</span>
            <span className="inline-flex items-center gap-1"><Share2 className="h-3.5 w-3.5 text-amber-500" />{t('admin.upstream.supplier.stats.relay', { count: relayCount })}</span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className={secondaryButtonClass}
              onClick={() => void initializeSuppliers()}
              disabled={initializing || loading || busy}
              title={t('admin.upstream.supplier.actions.initializeHint')}
            >
              {initializing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {initializing
                ? t('admin.upstream.supplier.actions.initializing')
                : t('admin.upstream.supplier.actions.initialize')}
            </button>
            <button type="button" className={secondaryButtonClass} onClick={() => void load()} disabled={loading} title={t('common.actions.refresh')}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              {t('common.actions.refresh')}
            </button>
            <button type="button" className={primaryButtonClass} onClick={() => setEditor({ mode: 'create', supplier: null })} data-admin-upstream-primary-action>
              <Plus className="h-4 w-4" />
              {t('admin.upstream.supplier.actions.new')}
            </button>
          </div>
        </div>
      </div>
      <InlineError message={error} />
      {notice ? (
        <div role="status" className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="min-w-0 break-words">{notice}</span>
        </div>
      ) : null}
      <AdminTableShell>
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase text-slate-500 dark:bg-[#111] dark:text-slate-400">
            <tr>
              <th className="px-4 py-3">{t('admin.upstream.supplier.table.supplier')}</th>
              <th className="px-4 py-3">{t('admin.upstream.supplier.table.type')}</th>
              <th className="px-4 py-3">{t('admin.upstream.supplier.table.protocolAdapter')}</th>
              <th className="px-4 py-3">{t('admin.upstream.supplier.table.region')}</th>
              <th className="px-4 py-3">{t('admin.upstream.supplier.table.balance')}</th>
              <th className="px-4 py-3">{t('admin.upstream.supplier.table.status')}</th>
              <th className="px-4 py-3 text-right">{t('admin.upstream.supplier.table.actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
            {filteredItems.length === 0 ? <TableState loading={loading} empty={t('admin.upstream.supplier.empty')} colSpan={7} /> : filteredItems.map((supplier) => (
              <tr key={supplier.id} className="text-slate-700 hover:bg-slate-50/80 dark:text-slate-200 dark:hover:bg-white/[0.03]">
                <td className="px-4 py-3">
                  <button type="button" onClick={() => openSupplierCapabilities(supplier)} className="text-left">
                    <span className="block font-semibold text-slate-900 dark:text-white">{supplier.displayName}</span>
                    <span className="mt-0.5 block font-mono text-xs text-slate-500">{supplier.supplierCode}</span>
                  </button>
                </td>
                <td className="px-4 py-3"><SupplierTypeBadge type={supplier.supplierType as SupplierType} /></td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1">
                    {(supplier.protocols?.length ? supplier.protocols : []).map((protocol) => (
                      <span key={protocol.protocolCode} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300" title={protocol.protocolCode}>
                        {t(llmProtocolLabelKey(protocol.protocolCode))}
                      </span>
                    ))}
                    {!supplier.protocols?.length ? <span className="font-medium">{supplier.protocolCode}</span> : null}
                    <span className="text-xs text-slate-500">{supplier.adapterCode}</span>
                  </div>
                </td>
                <td className="px-4 py-3">{supplier.regionCode || '-'}</td>
                <td className="px-4 py-3">
                  <span
                    className="whitespace-nowrap font-mono text-sm text-slate-700 dark:text-slate-200"
                    title={supplier.balanceUpdatedAt ?? undefined}
                  >
                    {supplier.balanceAmount
                      ? supplier.balanceCurrency
                        ? formatRechargeMoney(supplier.balanceAmount, supplier.balanceCurrency)
                        : supplier.balanceAmount
                      : '-'}
                  </span>
                </td>
                <td className="px-4 py-3"><StatusBadge status={supplier.status} healthy={supplier.healthStatus} /></td>
                <td className="px-4 py-3">
                  <SupplierRowActions
                    supplier={supplier}
                    disabled={busy}
                    statusPending={statusPendingId === supplier.id}
                    onEdit={() => setEditor({ mode: 'edit', supplier })}
                    onToggleStatus={() => void toggleSupplierStatus(supplier)}
                    onEndpoints={() => openSupplierCapabilities(supplier, 'endpoints')}
                    onAuthMethods={() => openSupplierCapabilities(supplier, 'authMethods')}
                    onResources={() => openSupplierCapabilities(supplier, 'resources')}
                    onModelPolicy={() => setEditor({ mode: 'edit', supplier, initialRightTab: 'modelBlacklist' })}
                    onCopy={() => setEditor({ mode: 'copy', supplier })}
                    onRecharge={() => setRechargeTarget(supplier)}
                    onDelete={() => setDeleteTarget(supplier)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {totalCount > items.length ? (
          <p className="px-4 py-3 text-xs text-amber-600 dark:text-amber-400">
            {t('admin.upstream.common.truncated', 'Showing {{shown}} of {{total}} suppliers; refine the search to reach the rest.', { shown: items.length, total: totalCount })}
          </p>
        ) : null}
      </AdminTableShell>

      {editor ? (
        <SupplierDrawer
          mode={editor.mode}
          supplier={editor.supplier}
          initialRightTab={editor.initialRightTab}
          suggestedSupplierName={editor.mode === 'copy' && editor.supplier ? uniqueSupplierCopyName(editor.supplier, items) : undefined}
          catalog={catalog}
          busy={busy}
          onSubmit={(values) => void submitSupplier(values)}
          onClose={() => setEditor(null)}
        />
      ) : null}
      {selected ? (
        <SupplierCapabilities
          key={`${selected.id}:${capabilitySection}`}
          supplier={selected}
          initialSection={capabilitySection}
          onChanged={updateSelected}
          onClose={() => setSelected(null)}
        />
      ) : null}
      {rechargeTarget ? (
        <SupplierRechargeDialog
          supplierId={rechargeTarget.id}
          supplierName={rechargeTarget.displayName || rechargeTarget.supplierName}
          onClose={() => {
            setRechargeTarget(null);
            void load();
          }}
          onBalanceChanged={() => void load()}
        />
      ) : null}
      {deleteTarget ? (
        <ConfirmDialog
          title={t('admin.upstream.supplier.delete.title')}
          description={t('admin.upstream.supplier.delete.description', { name: deleteTarget.displayName })}
          confirmLabel={t('common.actions.delete')}
          tone="danger"
          isBusy={busy}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => void deleteSupplier()}
        />
      ) : null}
    </div>
  );
}

function SupplierDrawer({ mode, supplier, initialRightTab, suggestedSupplierName, catalog, busy, onSubmit, onClose }: {
  mode: SupplierDrawerMode;
  supplier: UpstreamSupplier | null;
  initialRightTab?: 'groups' | 'resources' | 'modelBlacklist';
  /** 复制模式的默认供应商名称（已去重），避免与原记录重名。 */
  suggestedSupplierName?: string;
  catalog: UpstreamResourceCatalogResponse | null;
  busy: boolean;
  onSubmit: (values: SupplierFormValues) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const isCopy = mode === 'copy';
  const isEdit = mode === 'edit';
  const [customEndpoints, setCustomEndpoints] = useState<UpstreamSupplierEndpointInput[]>([]);
  const [supplierType, setSupplierType] = useState<SupplierType>(supplier?.supplierType as SupplierType ?? 'official');
  const [defaultVendorCode, setDefaultVendorCode] = useState<string | null>(supplier?.defaultVendorCode ?? null);
  const [defaultBaseUrl, setDefaultBaseUrl] = useState(supplier?.defaultBaseUrl ?? '');
  const [regionCode, setRegionCode] = useState(supplier?.regionCode ?? '');
  const [protocols, setProtocols] = useState<LlmProtocolConfig[]>(() => {
    if (supplier?.protocols?.length) return supplier.protocols;
    // 旧数据兼容：协议记录为空但主协议在枚举内时回退勾选该协议待填
    if (supplier?.protocolCode && isKnownLlmProtocol(supplier.protocolCode)) {
      return [{ protocolCode: supplier.protocolCode as LlmProtocolConfig['protocolCode'], baseUrl: '' }];
    }
    // 新建：空起点，由选择 vendor 的级联自动勾选协议
    return [];
  });
  // 每个协议行（将派生为 protocol-* 中转站）的官方 vendor 多选，protocolCode → vendorCodes[]
  const [protocolVendors, setProtocolVendors] = useState<Record<string, string[]>>({});
  const [selection, setSelection] = useState<ResourceSelection>(emptyResourceSelection());
  // 认证方式：预设枚举多选；已存在但不属于任何预设的自定义认证方式原样保留
  const [selectedAuthPresets, setSelectedAuthPresets] = useState<string[]>(() => (supplier ? [] : ['api-key']));
  const [preservedAuthMethods, setPreservedAuthMethods] = useState<UpstreamSupplierAuthMethodInput[]>([]);
  // 模型黑白名单（结构 {vendorCode, models}，与账号分组一致）
  const [modelBlacklist, setModelBlacklist] = useState<UpstreamSupplierModelListEntry[]>(() => supplier?.modelBlacklist ?? []);
  const [modelWhitelist, setModelWhitelist] = useState<UpstreamSupplierModelListEntry[]>(() => supplier?.modelWhitelist ?? []);
  const [rightTab, setRightTab] = useState<'groups' | 'resources' | 'modelBlacklist'>(initialRightTab ?? 'groups');
  const [resourcesLoading, setResourcesLoading] = useState(Boolean(supplier));
  // 复制/编辑还要读取来源端点：未读完就提交会把「复制内容」变成静默丢端点
  const [endpointsLoading, setEndpointsLoading] = useState(Boolean(supplier));
  const relationsLoading = resourcesLoading || endpointsLoading;
  const [formError, setFormError] = useState<string | null>(null);

  const vendorResources = useMemo(() => (catalog?.resources ?? []).filter((resource) => resource.resourceType === 'vendor'), [catalog]);
  // 官方 vendor 多选选项（协议行/中转站共用）
  const officialVendorOptions = useMemo(() => vendorResources
    .filter((resource) => resource.vendorCode)
    .map((resource) => ({ vendorCode: resource.vendorCode as string, label: resource.displayName })), [vendorResources]);
  // 模型黑白名单可选的 vendor 列表（含已配置但目录中已下线的 vendor）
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
  const grantableVendorResources = useMemo(() => {
    if (!defaultVendorCode) return [];
    return (catalog?.resources ?? []).filter((resource) => resource.vendorCode === defaultVendorCode);
  }, [catalog, defaultVendorCode]);
  const vendorGranted = useMemo(() => {
    if (!defaultVendorCode) return false;
    return grantableVendorResources.length > 0 && grantableVendorResources.every((resource) => selection.resourceCodes.includes(resource.resourceCode));
  }, [grantableVendorResources, selection.resourceCodes]);

  useEffect(() => {
    if (!supplier) return;
    let cancelled = false;
    void Promise.all([
      upstreamService.suppliers.listResources(supplier.id),
      upstreamService.suppliers.listAuthMethods(supplier.id),
    ])
      .then(([items, methods]) => {
        if (cancelled) return;
        setSelection(toSelection(items.map(({ resourceCode, resourceGroupCode, grantType, priority, status }) => ({ resourceCode, resourceGroupCode, grantType, priority, status }))));
        const known = new Set(AUTH_METHOD_PRESETS.map((preset) => preset.code));
        const mapped = methods.filter((method) => known.has(method.authMethodCode));
        setSelectedAuthPresets(mapped.length > 0
          ? mapped.map((method) => method.authMethodCode)
          : ['api-key']);
        setPreservedAuthMethods(methods
          .filter((method) => !known.has(method.authMethodCode))
          .map(({ authMethodCode, authMethodName, authType, configSchema, runtimeAuthConfig, priority, status }) => ({ authMethodCode, authMethodName, authType, configSchema, runtimeAuthConfig, priority, status })));
      })
      .catch((cause) => {
        if (!cancelled) setFormError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
      })
      .finally(() => {
        if (!cancelled) setResourcesLoading(false);
      });
    return () => { cancelled = true; };
  }, [supplier, t]);

  // 编辑/复制模式：把已存在的 protocol-* 中转站官方 vendor 回填到对应协议行，
  // 并留取手工维护的非协议端点（复制时随首次写入一并复制）；
  // 旧数据（空 vendor）自动带供应商默认 vendor，兼容必填语义
  useEffect(() => {
    if (!supplier) return;
    let cancelled = false;
    void upstreamService.suppliers.listEndpoints(supplier.id)
      .then((items) => {
        if (cancelled) return;
        const filled: Record<string, string[]> = {};
        for (const endpoint of items) {
          const code = endpoint.endpointCode;
          if (code && code.startsWith('protocol-') && (endpoint.vendorCodes?.length ?? 0) > 0) {
            filled[code.slice('protocol-'.length)] = endpoint.vendorCodes;
          }
        }
        setCustomEndpoints(items
          .filter((endpoint) => !(endpoint.endpointCode ?? '').startsWith('protocol-'))
          .map(({ endpointCode, endpointName, baseUrl, protocolCode, regionCode, environment, priority, routingWeight, timeoutMs, status, vendorCodes }) => ({ endpointCode, endpointName, baseUrl, protocolCode, regionCode, environment, priority, routingWeight, timeoutMs, status, vendorCodes })));
        setProtocolVendors((current) => {
          // 用户已手动勾选的值优先；其余协议行（含旧数据空 vendor）回填
          const merged: Record<string, string[]> = { ...filled };
          for (const [code, vendors] of Object.entries(current)) {
            if (vendors.length > 0) merged[code] = vendors;
          }
          const fallback = supplier.defaultVendorCode ?? '';
          for (const protocol of protocols) {
            if (fallback && !(merged[protocol.protocolCode]?.length)) merged[protocol.protocolCode] = [fallback];
          }
          return merged;
        });
      })
      .catch((cause) => {
        if (!cancelled) setFormError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
      })
      .finally(() => {
        if (!cancelled) setEndpointsLoading(false);
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supplier, t]);

  // 根据 sdkwork-models 的 vendor×region×协议配置，自动补填仍为空的协议行 Base URL（不覆盖已编辑的值）
  const fillEmptyProtocolBaseUrls = (vendorCode: string | null, region: string) => {
    setProtocols((current) => current.map((item) => (
      item.baseUrl.trim() ? item : { ...item, baseUrl: resolveVendorProtocolDefaultUrl(vendorCode, region, item.protocolCode)?.baseUrl ?? '' }
    )));
  };

  // 默认 Base URL（非 LLM 调用地址）同样按 vendor+region 自动填充：vendor 有原生官方
  // 域名时用原生域名，否则回退到该 vendor 的主协议官方地址。已被手工改过的值不覆盖。
  const fillDefaultBaseUrl = (vendorCode: string | null, region: string, previousDefault: string | undefined) => {
    setDefaultBaseUrl((current) => {
      const trimmed = current.trim();
      if (trimmed !== '' && trimmed !== previousDefault) return current;
      return vendorDefaultBaseUrl(vendorCode, region) ?? '';
    });
  };

  // 初始化后按当前 vendor+region 配置补填一次空的 Base URL（兼容历史数据/编辑场景）
  useEffect(() => {
    fillEmptyProtocolBaseUrls(defaultVendorCode, regionCode);
    fillDefaultBaseUrl(defaultVendorCode, regionCode, undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 已收录 vendor 的协议支持集：
  //   null = 目录未描述该 vendor（不做限制，保留手工配置）
  //   []   = 目录已描述且该 vendor 不发布任何 LLM API 协议（纯音视频厂商）
  const vendorProtocolSupport = useMemo(() => vendorSupportedProtocols(defaultVendorCode), [defaultVendorCode]);
  // 纯 native 厂商没有 LLM API 协议可勾选，不能再用「至少一个协议」卡住保存
  const vendorPublishesNoLlmProtocol = vendorProtocolSupport !== null && vendorProtocolSupport.length === 0;
  // 该 vendor 在目录里被明确记录为「不发布可拨号的官方地址」（如 Suno 无公开 API）：
  // 此时默认 Base URL 只能手填，且必须说明原因，而不是留一个看起来坏掉的空框。
  const vendorAddressUnavailable = useMemo(() => Boolean(vendorAddressUnavailableReason(defaultVendorCode)), [defaultVendorCode]);

  const handleVendorChange = (vendorCode: string) => {
    const previousVendor = defaultVendorCode;
    setDefaultVendorCode(vendorCode);
    fillDefaultBaseUrl(vendorCode, regionCode, vendorDefaultBaseUrl(previousVendor, regionCode));
    // 官方 vendor 切换联动：仍为默认值（或为空）的协议行跟随新的默认 vendor，手动多选过的行保留
    if (previousVendor !== vendorCode) {
      setProtocolVendors((current) => {
        const next: Record<string, string[]> = {};
        for (const [code, vendors] of Object.entries(current)) {
          if (vendors.length === 0 || (vendors.length === 1 && vendors[0] === previousVendor)) {
            next[code] = vendorCode ? [vendorCode] : [];
          } else {
            next[code] = vendors;
          }
        }
        return next;
      });
    }
    const supported = vendorSupportedProtocols(vendorCode);
    // 已知 vendor：联动勾选其支持的全部 LLM 协议，并按 region 自动填入官方默认 Base URL
    // 未收录 vendor：保留当前协议行；自动填入的地址重新解析，手动编辑的值保留
    const nextProtocols: LlmProtocolConfig[] = supported
      ? supported.map((protocolCode) => ({
          protocolCode,
          baseUrl: resolveVendorProtocolDefaultUrl(vendorCode, regionCode, protocolCode)?.baseUrl ?? '',
        }))
      : protocols.map((item) => {
          const previousDefault = resolveVendorProtocolDefaultUrl(defaultVendorCode, regionCode, item.protocolCode)?.baseUrl;
          if (item.baseUrl.trim() !== '' && item.baseUrl !== previousDefault) return item;
          return { ...item, baseUrl: resolveVendorProtocolDefaultUrl(vendorCode, regionCode, item.protocolCode)?.baseUrl ?? '' };
        });
    setProtocols(nextProtocols);
    // 官方供应商：自动勾选其全部资源 + 关联资源分组（vendorCodes 匹配）+ 当前协议的对应分组
    if (vendorCode) {
      const vendorResourceCodes = (catalog?.resources ?? [])
        .filter((resource) => resource.vendorCode === vendorCode)
        .map((resource) => resource.resourceCode);
      const protocolGroupCodesList = nextProtocols.flatMap((item) => protocolGroupCodes(item.protocolCode));
      setSelection({
        resourceCodes: vendorResourceCodes,
        resourceGroupCodes: [...new Set([...vendorGroupCodes(vendorCode), ...protocolGroupCodesList])],
      });
    }
  };

  // region 联动：归一化 region（cn/global）变化时自动填入的行跟随新 region 的默认地址，手动值保留
  const handleRegionChange = (value: string) => {
    const previousRegion = regionCode;
    setRegionCode(value);
    fillDefaultBaseUrl(defaultVendorCode, value, vendorDefaultBaseUrl(defaultVendorCode, previousRegion));
    if (normalizeVendorRegion(previousRegion) !== normalizeVendorRegion(value)) {
      setProtocols((current) => current.map((item) => {
        const previousDefault = resolveVendorProtocolDefaultUrl(defaultVendorCode, previousRegion, item.protocolCode)?.baseUrl;
        if (item.baseUrl.trim() !== '' && item.baseUrl !== previousDefault) return item;
        return { ...item, baseUrl: resolveVendorProtocolDefaultUrl(defaultVendorCode, value, item.protocolCode)?.baseUrl ?? '' };
      }));
    } else {
      fillEmptyProtocolBaseUrls(defaultVendorCode, value);
    }
  };

  /** 协议对应的资源分组（按供应商类型取映射，仅保留目录中真实存在的分组） */
  const protocolGroupCodes = (protocolCode: LlmProtocolConfig['protocolCode']): string[] =>
    ((supplierType === 'relay' ? PROTOCOL_RESOURCE_GROUPS[protocolCode]?.relay : PROTOCOL_RESOURCE_GROUPS[protocolCode]?.official) ?? [])
      .filter((code) => catalog?.resourceGroups.some((group) => group.groupCode === code));

  /** 该 vendor 的关联资源分组（排除全量 umbrella 分组与中继分组，避免过度授权） */
  const vendorGroupCodes = (vendorCode: string): string[] =>
    (catalog?.resourceGroups ?? [])
      .filter((group) => group.vendorCodes?.includes(vendorCode) && group.groupCode !== 'api.all' && !group.groupCode.startsWith('relay.'))
      .map((group) => group.groupCode);

  const toggleProtocol = (protocolCode: LlmProtocolConfig['protocolCode']) => {
    const adding = !protocols.some((item) => item.protocolCode === protocolCode);
    setProtocols((current) => {
      if (!adding) {
        return current.filter((item) => item.protocolCode !== protocolCode);
      }
      return [...current, { protocolCode, baseUrl: resolveVendorProtocolDefaultUrl(defaultVendorCode, regionCode, protocolCode)?.baseUrl ?? '' }];
    });
    // 新勾选协议自动带上默认官方 vendor；取消勾选时同步清理该行 vendor 选择
    setProtocolVendors((current) => {
      if (!adding) {
        const next = { ...current };
        delete next[protocolCode];
        return next;
      }
      return { ...current, [protocolCode]: defaultVendorCode ? [defaultVendorCode] : [] };
    });
    // 协议 ↔ 资源分组联动：勾选时加入对应分组，取消时移除
    const groupCodes = protocolGroupCodes(protocolCode);
    if (groupCodes.length === 0) return;
    setSelection((current) => ({
      ...current,
      resourceGroupCodes: adding
        ? [...new Set([...current.resourceGroupCodes, ...groupCodes])]
        : current.resourceGroupCodes.filter((code) => !groupCodes.includes(code)),
    }));
  };

  const grantVendor = () => {
    setSelection((current) => {
      const selected = new Set(current.resourceCodes);
      grantableVendorResources.forEach((resource) => selected.add(resource.resourceCode));
      // 一键授权联动：同时补上该 vendor 的关联资源分组与当前已勾选协议的对应分组
      const protocolGroupCodesList = protocols.flatMap((item) => protocolGroupCodes(item.protocolCode));
      const groups = new Set([...current.resourceGroupCodes, ...vendorGroupCodes(defaultVendorCode ?? ''), ...protocolGroupCodesList]);
      return { ...current, resourceCodes: [...selected], resourceGroupCodes: [...groups] };
    });
  };

  // A relay fronts every vendor and protocol by default. Keep the protocol
  // rows and their vendor bindings prefilled for a new relay; an existing or
  // copied supplier keeps its persisted configuration.
  const selectRelayType = () => {
    setSupplierType('relay');
    handleVendorChange('');
    if (isEdit || isCopy) return;
    const baseUrl = defaultBaseUrl.trim().replace(/\/+$/u, '');
    const anthropicBaseUrl = baseUrl.replace(/\/v1$/u, '');
    const defaultBaseUrlForProtocol = (protocolCode: LlmProtocolConfig['protocolCode']): string => {
      if (baseUrl === '') return '';
      return protocolCode === 'anthropic_messages' ? anthropicBaseUrl : baseUrl;
    };
    const relayProtocols: LlmProtocolConfig[] = LLM_PROTOCOLS.map((option) => ({
      protocolCode: option.code,
      baseUrl: defaultBaseUrlForProtocol(option.code),
    }));
    const allVendorCodes = officialVendorOptions.map((option) => option.vendorCode);
    setProtocols(relayProtocols);
    setProtocolVendors(Object.fromEntries(
      relayProtocols.map((protocol) => [protocol.protocolCode, allVendorCodes]),
    ));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // 关联数据未读完时不允许提交：复制会静默丢掉来源配置
    if (busy || relationsLoading) return;
    setFormError(null);
    if (!supplierType) return;
    if (supplierType === 'official' && !defaultVendorCode) {
      setFormError(t('admin.upstream.supplier.form.vendor.required'));
      return;
    }
    // 纯 native 厂商（Kling / Runway / Suno 等）不发布任何 LLM API 协议，
    // 不能要求运营为它编造一个协议行
    if (protocols.length === 0 && !vendorPublishesNoLlmProtocol) {
      setFormError(t('admin.upstream.supplier.form.protocols.required'));
      return;
    }
    if (protocols.some((protocol) => !protocol.baseUrl.trim())) {
      setFormError(t('admin.upstream.supplier.form.protocols.baseUrlRequired'));
      return;
    }
    // 官方 vendor 为必填项（仅中转站供应商需手动多选；官方供应商中转站自动绑定其自身 vendor）
    if (supplierType !== 'official' && protocols.some((protocol) => (protocolVendors[protocol.protocolCode]?.length ?? 0) === 0)) {
      setFormError(t('admin.upstream.supplier.form.protocols.vendorsRequired'));
      return;
    }
    // 认证方式：预设勾选项生成记录，旧自定义项原样保留
    const authMethodItems: UpstreamSupplierAuthMethodInput[] = [
      ...AUTH_METHOD_PRESETS
        .filter((preset) => selectedAuthPresets.includes(preset.code))
        .map((preset) => ({
          authMethodCode: preset.code,
          authMethodName: preset.name,
          authType: preset.authType,
          priority: 100,
          status: 1,
          configSchema: {},
          runtimeAuthConfig: preset.runtimeAuthConfig,
        })),
      ...preservedAuthMethods,
    ];
    if (authMethodItems.length === 0) {
      setFormError(t('admin.upstream.supplier.form.authMethods.required'));
      return;
    }
    const values = valuesFromForm(event.currentTarget, supplierType, defaultVendorCode, defaultBaseUrl, selection, protocols, protocolVendors, regionCode, authMethodItems, modelBlacklist, modelWhitelist);
    if (!values) {
      setFormError(t('admin.upstream.common.validation.required', { field: t('admin.upstream.supplier.form.supplierName') }));
      return;
    }
    // 复制来源的非协议端点随新建请求一并提交；编辑模式由提交阶段读取服务端现值，忽略该字段
    values.customEndpoints = customEndpoints;
    onSubmit(values);
  };

  return (
    <SidePanel
      title={isCopy
        ? t('admin.upstream.supplier.form.copyTitle')
        : isEdit
          ? t('admin.upstream.supplier.form.editTitle')
          : t('admin.upstream.supplier.form.createTitle')}
      subtitle={isCopy && supplier
        ? t('admin.upstream.supplier.form.copySubtitle', { name: supplier.displayName || supplier.supplierName })
        : undefined}
      anchor="left"
      widthClass="max-w-7xl"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={secondaryButtonClass} onClick={onClose} disabled={busy || relationsLoading}>{t('common.actions.cancel')}</button>
          <button type="submit" form="supplier-drawer-form" className={primaryButtonClass} disabled={busy || relationsLoading}>
            {(busy || relationsLoading) ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {isEdit ? t('common.actions.saveChanges') : t('admin.upstream.supplier.form.createAction')}
          </button>
        </>
      }
    >
      <form id="supplier-drawer-form" onSubmit={handleSubmit} className="grid gap-4 lg:h-full lg:min-h-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)] lg:grid-rows-[minmax(0,1fr)]">
        <div className="grid min-w-0 gap-3 lg:min-h-0 lg:overflow-y-auto">
          <InlineError message={formError} />
          <div>
            <p className="mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">{t('admin.upstream.supplier.form.supplierType')}<span className="ml-1 text-red-500">*</span></p>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setSupplierType('official')}
                className={`flex items-center gap-2.5 rounded-lg border p-2.5 text-left transition ${supplierType === 'official' ? 'border-lobster-500 bg-lobster-50/70 ring-2 ring-lobster-500/20 dark:border-lobster-500/60 dark:bg-lobster-500/10' : 'border-slate-200 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/[0.03]'}`}
              >
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${supplierType === 'official' ? 'bg-lobster-600 text-white' : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400'}`}>
                  <Building2 className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-slate-900 dark:text-white">{t('admin.upstream.supplier.type.official')}</span>
                  <span className="block truncate text-xs leading-snug text-slate-500 dark:text-slate-400">{t('admin.upstream.supplier.type.official.hint')}</span>
                </span>
                {supplierType === 'official' ? <Check className="ml-auto h-4 w-4 shrink-0 text-lobster-600 dark:text-lobster-300" /> : null}
              </button>
              <button
                type="button"
                onClick={selectRelayType}
                className={`flex items-center gap-2.5 rounded-lg border p-2.5 text-left transition ${supplierType === 'relay' ? 'border-amber-500 bg-amber-50/70 ring-2 ring-amber-500/20 dark:border-amber-500/60 dark:bg-amber-500/10' : 'border-slate-200 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/[0.03]'}`}
              >
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${supplierType === 'relay' ? 'bg-amber-500 text-white' : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400'}`}>
                  <Share2 className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-slate-900 dark:text-white">{t('admin.upstream.supplier.type.relay')}</span>
                  <span className="block truncate text-xs leading-snug text-slate-500 dark:text-slate-400">{t('admin.upstream.supplier.type.relay.hint')}</span>
                </span>
                {supplierType === 'relay' ? <Check className="ml-auto h-4 w-4 shrink-0 text-amber-500" /> : null}
              </button>
            </div>
          </div>

          {supplierType === 'official' ? (
            <div className="flex items-end gap-2.5">
              <DrawerField label={t('admin.upstream.supplier.form.vendor.label')} required className="flex-1" hint={vendorResources.length === 0 ? t('admin.upstream.supplier.form.vendor.catalogUnavailable') : undefined}>
                <select
                  className={selectClass}
                  value={defaultVendorCode ?? ''}
                  onChange={(event) => handleVendorChange(event.currentTarget.value)}
                  disabled={vendorResources.length === 0}
                >
                  <option value="">{t('admin.upstream.supplier.form.vendor.placeholder')}</option>
                  {vendorResources.map((resource) => (
                    <option key={resource.resourceCode} value={resource.vendorCode ?? ''}>{resource.displayName} ({resource.vendorCode})</option>
                  ))}
                </select>
              </DrawerField>
              <DrawerField label={t('admin.upstream.common.fields.regionCode')} className="w-44">
                <SdkworkSearchableSelect
                  className="h-9"
                  value={regionCode}
                  onValueChange={(value) => handleRegionChange(value)}
                  options={[
                    { value: 'global', label: t('admin.upstream.supplier.protocols.region.global') },
                    { value: 'cn', label: t('admin.upstream.supplier.protocols.region.cn') },
                  ]}
                  placeholder={t('admin.upstream.common.fields.regionCode')}
                  searchPlaceholder={t('admin.upstream.common.fields.regionCode')}
                  emptyText={t('admin.upstream.common.fields.regionCode')}
                />
              </DrawerField>
              <button type="button" className={secondaryButtonClass} onClick={grantVendor} disabled={!defaultVendorCode || grantableVendorResources.length === 0}>
                {vendorGranted ? <Check className="h-4 w-4 text-emerald-500" /> : null}
                {vendorGranted ? t('admin.upstream.supplier.form.vendor.granted') : t('admin.upstream.supplier.form.vendor.grantAll')}
              </button>
            </div>
          ) : null}

        <FormSection title={t('admin.upstream.supplier.form.section.basic')}>
          <div className="grid grid-cols-2 gap-4">
            <DrawerField label={t('admin.upstream.supplier.form.supplierName')} required><input name="supplierName" className={inputClass} defaultValue={suggestedSupplierName ?? supplier?.supplierName} required /></DrawerField>
            <DrawerField label={t('admin.upstream.supplier.form.displayName')} hint={t('admin.upstream.supplier.form.displayNameHint')}><input name="displayName" className={inputClass} defaultValue={isCopy && supplier ? `${supplier.displayName || supplier.supplierName}${t('admin.upstream.supplier.form.copyDisplaySuffix')}` : supplier?.displayName} /></DrawerField>
          </div>
        </FormSection>
        <FormSection title={t('admin.upstream.supplier.form.section.protocol')}>
          <div className={`grid gap-4 ${supplierType === 'official' ? 'grid-cols-3' : 'grid-cols-4'}`}>
            <DrawerField
              label={t('admin.upstream.supplier.form.defaultBaseUrl.label')}
              hint={vendorAddressUnavailable
                ? t('admin.upstream.supplier.form.defaultBaseUrl.unavailable')
                : t('admin.upstream.supplier.form.defaultBaseUrl.hint')}
              className={supplierType === 'official' ? 'col-span-3' : 'col-span-4'}
            >
              <input aria-label={t('admin.upstream.supplier.form.defaultBaseUrl.label')} placeholder="https://api.example.com/v1" className={inputClass} value={defaultBaseUrl} onChange={(event) => setDefaultBaseUrl(event.currentTarget.value)} />
            </DrawerField>
            <DrawerField label={t('admin.upstream.supplier.form.protocols.title')} required={!vendorPublishesNoLlmProtocol} hint={t('admin.upstream.supplier.form.protocols.description')} className={supplierType === 'official' ? 'col-span-3' : 'col-span-4'}>
              <div className="grid grid-cols-3 gap-1.5">
                {LLM_PROTOCOLS.map((option) => {
                  const checked = protocols.some((item) => item.protocolCode === option.code);
                  const supported = vendorProtocolSupport === null || vendorProtocolSupport.includes(option.code);
                  return (
                    <label key={option.code} className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 transition ${checked ? 'bg-lobster-50 text-lobster-700 ring-1 ring-lobster-500/30 dark:bg-lobster-500/10 dark:text-lobster-200' : 'text-slate-600 hover:bg-slate-100/70 dark:text-slate-300 dark:hover:bg-white/5'} ${supported ? 'cursor-pointer' : 'cursor-not-allowed opacity-40'}`}>
                      <input type="checkbox" className="h-4 w-4 shrink-0 accent-lobster-600" checked={checked} disabled={!supported} onChange={() => toggleProtocol(option.code)} />
                      <span className="min-w-0 truncate text-sm font-medium text-slate-700 dark:text-slate-200">{t(option.labelKey)}</span>
                    </label>
                  );
                })}
              </div>
              {vendorPublishesNoLlmProtocol ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">{t('admin.upstream.supplier.form.protocols.nativeOnly')}</p>
              ) : null}
              {protocols.length > 0 ? (
                <div className="grid gap-1">
                  {protocols.map((protocol, index) => (
                    <div key={protocol.protocolCode} className="grid gap-1">
                      <div className="grid grid-cols-[200px_minmax(0,1fr)_auto] items-center gap-2">
                        <span className="truncate text-sm font-medium text-slate-700 dark:text-slate-200" title={protocol.protocolCode}>
                          {t(llmProtocolLabelKey(protocol.protocolCode))}
                        </span>
                        <input aria-label={t('admin.upstream.common.fields.baseUrl')} placeholder="https://api.example.com/v1" className={inputClass} value={protocol.baseUrl} onChange={(event) => { const value = event.currentTarget.value; setProtocols((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, baseUrl: value } : item)); }} />
                        {defaultVendorCode && !resolveVendorProtocolDefaultUrl(defaultVendorCode, regionCode, protocol.protocolCode) ? (
                          <span className="shrink-0 text-xs text-slate-400 dark:text-slate-500">{t('admin.upstream.supplier.form.protocols.noDefault')}</span>
                        ) : null}
                      </div>
                      {/* 官方供应商的中转站自动绑定其自身 vendor；仅中转站供应商需要手动多选官方 vendor */}
                      {supplierType === 'relay' ? (
                        <div className="flex items-center gap-x-2">
                          <span className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">{t('admin.upstream.supplier.form.protocols.vendors.label')}<span className="ml-0.5 text-red-500">*</span></span>
                          <VendorMultiSelect
                            vendors={officialVendorOptions}
                            value={protocolVendors[protocol.protocolCode] ?? []}
                            onChange={(next) => setProtocolVendors((current) => ({ ...current, [protocol.protocolCode]: next }))}
                            placeholder={t('admin.upstream.supplier.endpoints.vendors.placeholder')}
                          />
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </DrawerField>
            <DrawerField label={t('admin.upstream.common.fields.environment')}><select name="environment" className={selectClass} defaultValue={supplier?.environment ?? 1}><option value="1">{t('admin.upstream.common.environment.production')}</option><option value="2">{t('admin.upstream.common.environment.sandbox')}</option></select></DrawerField>
            <DrawerField label={t('admin.upstream.common.fields.status')}><select name="status" className={selectClass} defaultValue={supplier?.status ?? 1}><option value="1">{t('common.status.active')}</option><option value="0">{t('common.status.disabled')}</option></select></DrawerField>
            <DrawerField label={t('admin.upstream.supplier.form.sortOrder')}><input name="sortOrder" type="number" min="0" className={inputClass} defaultValue={supplier?.sortOrder ?? 100} /></DrawerField>
            {supplierType !== 'official' ? (
              <DrawerField label={t('admin.upstream.common.fields.regionCode')} hint={t('admin.upstream.common.fields.regionCodeHint')}>
                <SdkworkSearchableSelect
                  className="h-9"
                  value={regionCode}
                  onValueChange={(value) => handleRegionChange(value)}
                  options={[
                    { value: 'global', label: t('admin.upstream.supplier.protocols.region.global') },
                    { value: 'cn', label: t('admin.upstream.supplier.protocols.region.cn') },
                  ]}
                  placeholder={t('admin.upstream.common.fields.regionCode')}
                  searchPlaceholder={t('admin.upstream.common.fields.regionCode')}
                  emptyText={t('admin.upstream.common.fields.regionCode')}
                />
              </DrawerField>
            ) : null}
          </div>
        </FormSection>
        <FormSection title={t('admin.upstream.supplier.form.authMethods.title')}>
          <div className="grid gap-1.5">
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {AUTH_METHOD_PRESETS.map((preset) => {
                const checked = selectedAuthPresets.includes(preset.code);
                return (
                  <label key={preset.code} className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 transition ${checked ? 'bg-lobster-50 text-lobster-700 ring-1 ring-lobster-500/30 dark:bg-lobster-500/10 dark:text-lobster-200' : 'text-slate-600 hover:bg-slate-100/70 dark:text-slate-300 dark:hover:bg-white/5'} cursor-pointer`}>
                    <input type="checkbox" className="h-4 w-4 shrink-0 accent-lobster-600" checked={checked} onChange={() => setSelectedAuthPresets((current) => current.includes(preset.code) ? current.filter((item) => item !== preset.code) : [...current, preset.code])} />
                    <span className="min-w-0 truncate text-sm font-medium">{t(preset.labelKey)}</span>
                  </label>
                );
              })}
            </div>
            {preservedAuthMethods.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-xs text-slate-400 dark:text-slate-500">{t('admin.upstream.supplier.form.authMethods.preserved')}</span>
                {preservedAuthMethods.map((method) => (
                  <span key={method.authMethodCode} className="inline-flex max-w-full items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">
                    <span className="min-w-0 truncate">{method.authMethodName} ({method.authMethodCode})</span>
                    <button type="button" title={t('common.actions.remove')} aria-label={t('common.actions.remove')} className="shrink-0 text-slate-400 transition hover:text-red-500" onClick={() => setPreservedAuthMethods((current) => current.filter((item) => item !== method))}><X className="h-3 w-3" /></button>
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </FormSection>
        <FormSection title={t('admin.upstream.supplier.form.section.links')}>
          <div className="grid grid-cols-2 gap-4">
            <DrawerField label={t('admin.upstream.supplier.form.websiteUrl')}><input name="websiteUrl" type="url" className={inputClass} defaultValue={supplier?.websiteUrl ?? ''} /></DrawerField>
            <DrawerField label={t('admin.upstream.supplier.form.documentationUrl')}><input name="docsUrl" type="url" className={inputClass} defaultValue={supplier?.docsUrl ?? ''} /></DrawerField>
          </div>
          <div className="mt-3"><DrawerField label={t('admin.upstream.common.fields.description')}><textarea name="description" rows={2} style={{ minHeight: '3.5rem' }} className={textAreaClass} defaultValue={supplier?.description ?? ''} /></DrawerField></div>
        </FormSection>
        </div>

        <div className="flex min-w-0 flex-col lg:min-h-0">
          <div className="mb-2 flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-white/5">
            {([['groups', 'admin.upstream.supplier.resources.tab.groups'], ['resources', 'admin.upstream.supplier.resources.tab.resources'], ['modelBlacklist', 'admin.upstream.supplier.tab.modelBlacklist']] as const).map(([key, labelKey]) => (
              <button key={key} type="button" onClick={() => setRightTab(key)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${rightTab === key ? 'bg-white text-slate-900 shadow-sm dark:bg-white/10 dark:text-white' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`}>
                {t(labelKey)}
              </button>
            ))}
          </div>
          {rightTab === 'modelBlacklist' ? (
            <div className="grid content-start gap-3">
              <ModelAccessListEditor
                title={t('admin.upstream.supplier.modelList.blacklistTitle')}
                hint={t('admin.upstream.supplier.modelList.blacklistHint')}
                entries={modelBlacklist}
                vendors={availableVendors}
                danger
                keyPrefix="admin.upstream.supplier.modelList"
                onEntriesChange={setModelBlacklist}
                t={t}
              />
              <ModelAccessListEditor
                title={t('admin.upstream.supplier.modelList.whitelistTitle')}
                hint={t('admin.upstream.supplier.modelList.whitelistHint')}
                entries={modelWhitelist}
                vendors={availableVendors}
                danger={false}
                keyPrefix="admin.upstream.supplier.modelList"
                onEntriesChange={setModelWhitelist}
                t={t}
              />
            </div>
          ) : catalog ? (
            <ResourcePicker
              resources={catalog.resources}
              resourceGroups={catalog.resourceGroups}
              selection={selection}
              onChange={setSelection}
              flat
              fixedTab={rightTab}
              className="flex min-h-0 flex-1 flex-col"
              listClassName="min-h-0 flex-1 max-h-80 lg:max-h-none"
            />
          ) : (
            <div className="rounded-md border border-slate-200 p-4 text-center text-sm text-slate-500 dark:border-white/10">{t('admin.upstream.common.errors.operationFailed')}</div>
          )}
        </div>
      </form>
    </SidePanel>
  );
}

function valuesFromForm(form: HTMLFormElement, supplierType: SupplierType, defaultVendorCode: string | null, defaultBaseUrl: string, selection: ResourceSelection, protocols: LlmProtocolConfig[], protocolVendors: Record<string, string[]>, regionCode: string, authMethods: UpstreamSupplierAuthMethodInput[], modelBlacklist: UpstreamSupplierModelListEntry[], modelWhitelist: UpstreamSupplierModelListEntry[]): SupplierFormValues | null {
  const formData = new FormData(form);
  const read = (key: string) => String(formData.get(key) ?? '').trim();
  const supplierName = read('supplierName');
  if (!supplierName) return null;
  return {
    supplierName,
    displayName: read('displayName'),
    description: read('description'),
    supplierType,
    defaultVendorCode,
    defaultBaseUrl,
    adapterCode: 'openai',
    protocols,
    protocolVendors,
    authMethods,
    modelBlacklist,
    modelWhitelist,
    websiteUrl: read('websiteUrl'),
    docsUrl: read('docsUrl'),
    regionCode,
    environment: numericFormValue(formData, 'environment', 1),
    sortOrder: numericFormValue(formData, 'sortOrder', 100),
    status: numericFormValue(formData, 'status', 1),
    resources: toEntitlements(selection),
    // 复制模式在提交前由抽屉写入来源的非协议端点；其余模式为空
    customEndpoints: [],
  };
}

function numericFormValue(form: FormData, key: string, fallback: number): number {
  const value = Number(form.get(key));
  return Number.isFinite(value) ? value : fallback;
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="min-w-0">
      <h3 className="mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">{title}</h3>
      {children}
    </section>
  );
}

/** 抽屉表单字段：说明文字渲染在标签行右侧（截断+悬浮全文），
 *  避免多列布局中提示文字出现在输入框下方导致同一行字段错位 */
function DrawerField({ label, required, hint, className, children }: { label: string; required?: boolean; hint?: string; className?: string; children: ReactNode }) {
  return (
    <label className={`grid min-w-0 gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 ${className ?? ''}`}>
      <span className="flex min-w-0 items-baseline justify-between gap-2">
        <span className="shrink-0">{label}{required ? <span className="ml-1 text-red-500">*</span> : null}</span>
        {hint ? <span className="truncate text-xs font-normal text-slate-400 dark:text-slate-500" title={hint}>{hint}</span> : null}
      </span>
      {children}
    </label>
  );
}

function SupplierCapabilities({ supplier, initialSection = 'endpoints', onChanged, onClose }: {
  supplier: UpstreamSupplier;
  initialSection?: 'endpoints' | 'authMethods' | 'resources';
  onChanged: (supplier: UpstreamSupplier) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [endpoints, setEndpoints] = useState<UpstreamSupplierEndpointInput[]>([]);
  const [authMethods, setAuthMethods] = useState<UpstreamSupplierAuthMethodInput[]>([]);
  const [resources, setResources] = useState<UpstreamResourceEntitlementInput[]>([]);
  const [catalog, setCatalog] = useState<UpstreamResourceCatalogResponse | null>(null);
  const [resourcePickerOpen, setResourcePickerOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<'endpoints' | 'authMethods' | 'resources'>(initialSection);
  const [loading, setLoading] = useState(true);
  const [busySection, setBusySection] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  // 各分区加载时的基线快照（JSON 比较判定脏状态，全量替换语义）
  const [baselines, setBaselines] = useState({ endpoints: '[]', authMethods: '[]', resources: '[]' });
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
  }, []);

  const dirty = {
    endpoints: JSON.stringify(endpoints) !== baselines.endpoints,
    authMethods: JSON.stringify(authMethods) !== baselines.authMethods,
    resources: JSON.stringify(resources) !== baselines.resources,
  };

  const showSaveMessage = (message: string) => {
    setSaveMessage(message);
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => setSaveMessage(null), 2500);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextEndpoints, nextAuthMethods, nextResources] = await Promise.all([
        upstreamService.suppliers.listEndpoints(supplier.id),
        upstreamService.suppliers.listAuthMethods(supplier.id),
        upstreamService.suppliers.listResources(supplier.id),
      ]);
      const nextEndpointsInput = nextEndpoints.map(({ endpointCode, endpointName, baseUrl, protocolCode, regionCode, environment, priority, routingWeight, timeoutMs, status, vendorCodes }) => ({ endpointCode, endpointName, baseUrl, protocolCode, regionCode, environment, priority, routingWeight, timeoutMs, status, vendorCodes }));
      const nextAuthMethodsInput = nextAuthMethods.map(({ authMethodCode, authMethodName, authType, configSchema, runtimeAuthConfig, priority, status }) => ({ authMethodCode, authMethodName, authType, configSchema, runtimeAuthConfig, priority, status }));
      const nextResourcesInput = nextResources.map(({ resourceCode, resourceGroupCode, grantType, priority, status }) => ({ resourceCode, resourceGroupCode, grantType, priority, status }));
      setEndpoints(nextEndpointsInput);
      setAuthMethods(nextAuthMethodsInput);
      setResources(nextResourcesInput);
      setBaselines({
        endpoints: JSON.stringify(nextEndpointsInput),
        authMethods: JSON.stringify(nextAuthMethodsInput),
        resources: JSON.stringify(nextResourcesInput),
      });
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setLoading(false);
    }
  }, [supplier.id, t]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    let cancelled = false;
    void upstreamService.fetchResourceCatalog()
      .then((value) => {
        if (!cancelled && value && Array.isArray(value.resources) && Array.isArray(value.resourceGroups)) {
          setCatalog(value);
        }
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const save = async (section: 'endpoints' | 'authMethods' | 'resources') => {
    setBusySection(section);
    setError(null);
    setSaveMessage(null);
    try {
      if (section === 'endpoints') {
        // 前端预校验，避免不完整行提交后被后端拒绝
        if (!endpoints.every((endpoint) => endpoint.endpointCode.trim() && endpoint.endpointName.trim() && endpoint.baseUrl.trim())) {
          setError(t('admin.upstream.supplier.endpoints.incomplete'));
          return;
        }
        // 官方供应商的中转站自动绑定其自身 vendor；仅中转站供应商需手动选择官方 vendor（必填）
        const items = supplier.supplierType === 'official' && supplier.defaultVendorCode
          ? endpoints.map((endpoint) => ({ ...endpoint, vendorCodes: [supplier.defaultVendorCode as string] }))
          : endpoints;
        if (supplier.supplierType !== 'official' && items.some((endpoint) => (endpoint.vendorCodes?.length ?? 0) === 0)) {
          setError(t('admin.upstream.supplier.endpoints.vendors.required'));
          return;
        }
        await upstreamService.suppliers.replaceEndpoints(supplier, { items });
      }
      if (section === 'authMethods') {
        if (!authMethods.every((method) => method.authMethodCode.trim() && method.authMethodName.trim())) {
          setError(t('admin.upstream.supplier.auth.incomplete'));
          return;
        }
        await upstreamService.suppliers.replaceAuthMethods(supplier, { items: authMethods });
      }
      if (section === 'resources') await upstreamService.suppliers.replaceResources(supplier, { items: resources });
      const refreshed = await upstreamService.suppliers.retrieve(supplier.id);
      onChanged(refreshed);
      await load();
      setResourcePickerOpen(false);
      showSaveMessage(t('admin.upstream.supplier.save.success'));
    } catch (cause) {
      setError(errorMessageI18n(cause, t('admin.upstream.common.errors.operationFailed'), t));
    } finally {
      setBusySection(null);
    }
  };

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
  // 官方 vendor 选项（资源目录中 resourceType === 'vendor'）
  const vendorOptions = useMemo(() => (catalog?.resources ?? [])
    .filter((resource) => resource.resourceType === 'vendor' && resource.vendorCode)
    .map((resource) => ({ vendorCode: resource.vendorCode as string, label: resource.displayName })), [catalog]);

  // 当前 Vendor 的标准 Base URL（有官方地址时展示提示）；无 Vendor 或目录未收录时为空
  const vendorStandardUrl = useMemo(
    () => vendorStandardBaseUrl(supplier.defaultVendorCode, supplier.regionCode),
    [supplier.defaultVendorCode, supplier.regionCode],
  );
  // 端点 Base URL 生成：优先按（vendor+region+协议）解析官方默认，协议未选或未收录时回退 vendor 标准地址
  const resolveEndpointBaseUrl = (endpoint: UpstreamSupplierEndpointInput): string => {
    const endpointRegion = endpoint.regionCode ?? supplier.regionCode;
    if (endpoint.protocolCode && isKnownLlmProtocol(endpoint.protocolCode)) {
      const protocolDefault = resolveVendorProtocolDefaultUrl(supplier.defaultVendorCode, endpointRegion, endpoint.protocolCode as LlmProtocolConfig['protocolCode'])?.baseUrl;
      if (protocolDefault) return protocolDefault;
    }
    return resolveVendorBaseUrl(supplier.defaultVendorCode, endpointRegion, endpoint.baseUrl);
  };
  // 运行时默认端点 = active 端点中 priority 最小者（priority ASC → routing_weight DESC → id ASC）
  const defaultEndpointIndex = useMemo(() => {
    let bestIndex = -1;
    endpoints.forEach((endpoint, index) => {
      if (endpoint.status !== 1) return;
      if (bestIndex === -1 || (endpoint.priority ?? 100) < (endpoints[bestIndex].priority ?? 100)) {
        bestIndex = index;
      }
    });
    return bestIndex;
  }, [endpoints]);

  // 详情抽屉副标题：供应商类型 · LLM 协议（主协议/全部协议）
  const detailSubtitle = useMemo(() => {
    const typeLabel = supplier.supplierType === 'relay'
      ? t('admin.upstream.supplier.type.relay')
      : t('admin.upstream.supplier.type.official');
    const protocolsLabel = supplier.protocols?.length
      ? supplier.protocols.map((protocol) => t(llmProtocolLabelKey(protocol.protocolCode))).join(' / ')
      : supplier.protocolCode;
    return `${typeLabel} · ${protocolsLabel}`;
  }, [supplier, t]);

  return (
    <SidePanel
      title={supplier.displayName}
      subtitle={detailSubtitle}
      anchor="left"
      widthClass="max-w-6xl"
      onClose={onClose}
    >
      <div className="grid gap-4">
        <InlineError message={error} />
        {saveMessage ? (
          <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {saveMessage}
          </div>
        ) : null}
        {supplier.websiteUrl || supplier.docsUrl ? (
          <div className="flex flex-wrap gap-2">
            {supplier.websiteUrl ? <a className={secondaryButtonClass} href={supplier.websiteUrl} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />{t('admin.upstream.supplier.links.website')}</a> : null}
            {supplier.docsUrl ? <a className={secondaryButtonClass} href={supplier.docsUrl} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />{t('admin.upstream.supplier.links.documentation')}</a> : null}
          </div>
        ) : null}
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-white/5">
          {([['endpoints', 'admin.upstream.supplier.tab.endpoints'], ['authMethods', 'admin.upstream.supplier.tab.authMethods'], ['resources', 'admin.upstream.supplier.tab.resources']] as const).map(([key, labelKey]) => (
            <button key={key} type="button" onClick={() => setActiveSection(key)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition ${activeSection === key ? 'bg-white text-slate-900 shadow-sm dark:bg-white/10 dark:text-white' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'}`}>
              {t(labelKey)}
              {dirty[key] ? <span className="h-1.5 w-1.5 rounded-full bg-lobster-500" /> : null}
            </button>
          ))}
        </div>
        {activeSection === 'endpoints' ? (
          <div className="grid gap-1">
            <div className="grid grid-cols-[56px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)_100px_150px_72px_72px_32px] items-center gap-2 text-xs font-medium text-slate-400 dark:text-slate-500">
              <span>{t('admin.upstream.supplier.endpoints.default')}</span>
              <span>{t('admin.upstream.supplier.endpoints.code')}</span>
              <span>{t('admin.upstream.supplier.endpoints.name')}</span>
              <span className="flex min-w-0 items-center justify-between gap-2">
                <span>{t('admin.upstream.common.fields.baseUrl')}</span>
                {vendorStandardUrl ? <span className="truncate text-[10px] font-normal text-slate-400" title={t('admin.upstream.supplier.endpoints.generate.hint', { standard: vendorStandardUrl })}>{t('admin.upstream.supplier.endpoints.generate.hint', { standard: vendorStandardUrl })}</span> : null}
              </span>
              <span>{t('admin.upstream.common.fields.regionCode')}</span>
              <span>{t('admin.upstream.supplier.endpoints.protocol')}</span>
              <span>{t('admin.upstream.common.fields.priority')}</span>
              <span>{t('admin.upstream.common.fields.weight')}</span>
              <span />
            </div>
            {loading ? (
              <p className="py-8 text-center text-sm text-slate-500">{t('admin.upstream.common.status.loading')}</p>
            ) : endpoints.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">{t('admin.upstream.supplier.endpoints.empty')}</p>
            ) : endpoints.map((endpoint, index) => (
              <div key={`${endpoint.endpointCode}-${index}`}>
                <div className="grid grid-cols-[56px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)_100px_150px_72px_72px_32px] items-center gap-2">
                  {defaultEndpointIndex === index ? <span className="w-fit rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">{t('admin.upstream.supplier.endpoints.default')}</span> : null}
                  <input aria-label={t('admin.upstream.supplier.endpoints.code')} placeholder={t('admin.upstream.supplier.endpoints.code')} className={inputClass} value={endpoint.endpointCode} onChange={(event) => setEndpoints(updateAt(endpoints, index, { endpointCode: event.currentTarget.value }))} />
                  <input aria-label={t('admin.upstream.supplier.endpoints.name')} placeholder={t('admin.upstream.supplier.endpoints.name')} className={inputClass} value={endpoint.endpointName} onChange={(event) => setEndpoints(updateAt(endpoints, index, { endpointName: event.currentTarget.value }))} />
                  <div className="flex min-w-0 items-center gap-1.5">
                    <input aria-label={t('admin.upstream.common.fields.baseUrl')} placeholder="https://api.example.com/v1" className={inputClass} value={endpoint.baseUrl} onChange={(event) => setEndpoints(updateAt(endpoints, index, { baseUrl: event.currentTarget.value }))} />
                    <button type="button" title={t('admin.upstream.supplier.endpoints.generate.title')} className={`${secondaryButtonClass} w-9 shrink-0 px-0`} onClick={() => setEndpoints(updateAt(endpoints, index, { baseUrl: resolveEndpointBaseUrl(endpoint) }))}><Sparkles className="h-4 w-4" /></button>
                  </div>
                  <div className="min-w-0">
                    <SdkworkSearchableSelect
                      className="h-9"
                      value={endpoint.regionCode ?? ''}
                      onValueChange={(value) => setEndpoints(updateAt(endpoints, index, { regionCode: emptyToNull(value) }))}
                      options={[
                        { value: 'global', label: t('admin.upstream.supplier.protocols.region.global') },
                        { value: 'cn', label: t('admin.upstream.supplier.protocols.region.cn') },
                      ]}
                      placeholder={t('admin.upstream.common.fields.regionCode')}
                      searchPlaceholder={t('admin.upstream.common.fields.regionCode')}
                      emptyText={t('admin.upstream.common.fields.regionCode')}
                    />
                  </div>
                  <select aria-label={t('admin.upstream.supplier.endpoints.protocol')} className={selectClass} value={endpoint.protocolCode ?? ''} onChange={(event) => setEndpoints(updateAt(endpoints, index, { protocolCode: emptyToNull(event.currentTarget.value) }))}>
                    <option value="">{t('admin.upstream.supplier.form.protocols.none')}</option>
                    {LLM_PROTOCOLS.map((option) => <option key={option.code} value={option.code}>{t(option.labelKey)}</option>)}
                  </select>
                  <input aria-label={t('admin.upstream.common.fields.priority')} title={t('admin.upstream.common.fields.priority')} type="number" min="0" className={inputClass} value={endpoint.priority ?? 100} onChange={(event) => setEndpoints(updateAt(endpoints, index, { priority: Number(event.currentTarget.value) }))} />
                  <input aria-label={t('admin.upstream.common.fields.weight')} title={t('admin.upstream.common.fields.weight')} type="number" min="0" className={inputClass} value={endpoint.routingWeight ?? 100} onChange={(event) => setEndpoints(updateAt(endpoints, index, { routingWeight: Number(event.currentTarget.value) }))} />
                  <button type="button" title={t('common.actions.delete')} aria-label={t('common.actions.delete')} className={dangerButtonClass} onClick={() => setEndpoints(removeAt(endpoints, index))}><Trash2 className="h-4 w-4" /></button>
                </div>
                {/* 官方供应商的中转站自动绑定其自身 vendor（只读展示）；仅中转站供应商可手动多选官方 vendor */}
                {supplier.supplierType === 'relay' ? (
                  <div className="mt-1 flex items-center gap-x-2">
                    <span className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">{t('admin.upstream.supplier.endpoints.vendors.title')}<span className="ml-0.5 text-red-500">*</span></span>
                    <VendorMultiSelect vendors={vendorOptions} value={endpoint.vendorCodes ?? []} onChange={(next) => setEndpoints(updateAt(endpoints, index, { vendorCodes: next }))} placeholder={t('admin.upstream.supplier.endpoints.vendors.placeholder')} />
                  </div>
                ) : (
                  <div className="mt-1 flex items-center gap-x-2">
                    <span className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">{t('admin.upstream.supplier.endpoints.vendors.title')}</span>
                    <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">
                      <span className="min-w-0 truncate">{vendorOptions.find((vendor) => vendor.vendorCode === supplier.defaultVendorCode)?.label ?? supplier.defaultVendorCode}</span>
                    </span>
                  </div>
                )}
              </div>
            ))}
            <div className="mt-1 flex items-center gap-2">
              <button type="button" className={secondaryButtonClass} disabled={loading} onClick={() => setEndpoints((current) => [...current, emptyEndpoint()])}><Plus className="h-4 w-4" />{t('admin.upstream.common.actions.add')}</button>
              <span className="flex-1" />
              <button type="button" className={primaryButtonClass} disabled={loading || busySection !== null || !dirty.endpoints} onClick={() => void save('endpoints')}>
                {busySection === 'endpoints' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {t('admin.upstream.supplier.endpoints.save')}
              </button>
            </div>
          </div>
        ) : null}
        {activeSection === 'authMethods' ? (
          <div className="grid gap-1.5">
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_110px_110px_minmax(0,1fr)_32px] items-center gap-2 text-xs font-medium text-slate-400 dark:text-slate-500">
              <span>{t('admin.upstream.supplier.auth.code')}</span>
              <span>{t('admin.upstream.supplier.auth.name')}</span>
              <span>{t('admin.upstream.supplier.auth.type')}</span>
              <span>{t('admin.upstream.supplier.auth.transport')}</span>
              <span>{t('admin.upstream.supplier.auth.credentialParameter')}</span>
              <span />
            </div>
            {loading ? (
              <p className="py-8 text-center text-sm text-slate-500">{t('admin.upstream.common.status.loading')}</p>
            ) : authMethods.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">{t('admin.upstream.supplier.auth.empty')}</p>
            ) : authMethods.map((method, index) => (
              <div key={`${method.authMethodCode}-${index}`} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_110px_110px_minmax(0,1fr)_32px] items-center gap-2">
                <input aria-label={t('admin.upstream.supplier.auth.code')} placeholder={t('admin.upstream.supplier.auth.code')} className={inputClass} value={method.authMethodCode} onChange={(event) => setAuthMethods(updateAt(authMethods, index, { authMethodCode: event.currentTarget.value }))} />
                <input aria-label={t('admin.upstream.supplier.auth.name')} placeholder={t('admin.upstream.supplier.auth.name')} className={inputClass} value={method.authMethodName} onChange={(event) => setAuthMethods(updateAt(authMethods, index, { authMethodName: event.currentTarget.value }))} />
                <select aria-label={t('admin.upstream.supplier.auth.type')} className={selectClass} value={method.authType} onChange={(event) => setAuthMethods(updateAt(authMethods, index, authTypePatch(event.currentTarget.value as UpstreamSupplierAuthMethodInput['authType'])))}>
                  <option value="api_key">{t('admin.upstream.supplier.auth.type.apiKey')}</option><option value="bearer_token">{t('admin.upstream.supplier.auth.type.bearerToken')}</option><option value="custom">{t('admin.upstream.supplier.auth.type.custom')}</option>
                </select>
                <select aria-label={t('admin.upstream.supplier.auth.transport')} className={selectClass} value={method.runtimeAuthConfig.credentialTransport} disabled={method.authType === 'bearer_token'} onChange={(event) => setAuthMethods(updateAt(authMethods, index, { runtimeAuthConfig: authTransportConfig(event.currentTarget.value as 'bearer' | 'header' | 'query') }))}>
                  <option value="bearer">{t('admin.upstream.supplier.auth.transport.bearer')}</option><option value="header">{t('admin.upstream.supplier.auth.transport.header')}</option><option value="query">{t('admin.upstream.supplier.auth.transport.query')}</option>
                </select>
                <input aria-label={t('admin.upstream.supplier.auth.credentialParameter')} placeholder={t('admin.upstream.supplier.auth.credentialParameter')} className={inputClass} value={method.runtimeAuthConfig.credentialParameter ?? ''} disabled={method.runtimeAuthConfig.credentialTransport === 'bearer'} onChange={(event) => setAuthMethods(updateAt(authMethods, index, { runtimeAuthConfig: { ...method.runtimeAuthConfig, credentialParameter: emptyToNull(event.currentTarget.value) } }))} />
                <button type="button" title={t('common.actions.delete')} aria-label={t('common.actions.delete')} className={dangerButtonClass} onClick={() => setAuthMethods(removeAt(authMethods, index))}><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            <div className="mt-1 flex items-center gap-2">
              <button type="button" className={secondaryButtonClass} disabled={loading} onClick={() => setAuthMethods((current) => [...current, emptyAuthMethod()])}><Plus className="h-4 w-4" />{t('admin.upstream.common.actions.add')}</button>
              <span className="flex-1" />
              <button type="button" className={primaryButtonClass} disabled={loading || busySection !== null || !dirty.authMethods} onClick={() => void save('authMethods')}>
                {busySection === 'authMethods' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {t('admin.upstream.supplier.auth.save')}
              </button>
            </div>
          </div>
        ) : null}
        {activeSection === 'resources' ? (
          <div className="grid gap-3">
            {loading ? (
              <p className="py-8 text-center text-sm text-slate-500">{t('admin.upstream.common.status.loading')}</p>
            ) : (
              <>
                {resourcePickerOpen && catalog ? (
                  <ResourcePicker resources={catalog.resources} resourceGroups={catalog.resourceGroups} selection={resourceSelection} onChange={setResourceSelection} />
                ) : null}
                {resources.length === 0 && !resourcePickerOpen ? <p className="py-8 text-center text-sm text-slate-500">{t('admin.upstream.supplier.resources.empty')}</p> : null}
                <div className="flex flex-wrap gap-2">
                  {resources.map((resource, index) => (
                    <span key={`${resource.resourceCode ?? resource.resourceGroupCode}-${index}`} className="inline-flex max-w-full items-center gap-1.5 rounded-md bg-slate-100 py-1 pl-2.5 pr-1.5 text-xs font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">
                      <span className="min-w-0">
                        <span className="block truncate">{resourceLabel(resource)}</span>
                        <span className="block truncate font-mono text-[10px] text-slate-400">{resource.resourceCode ?? resource.resourceGroupCode}</span>
                      </span>
                      <button type="button" title={t('common.actions.delete')} className="rounded-full p-0.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-300" onClick={() => removeResource(index)}><Trash2 className="h-3 w-3" /></button>
                    </span>
                  ))}
                </div>
              </>
            )}
            <div className="mt-1 flex items-center gap-2">
              <button type="button" className={secondaryButtonClass} disabled={loading} onClick={() => setResourcePickerOpen((current) => !current)}><Plus className="h-4 w-4" />{t('admin.upstream.supplier.resources.add')}</button>
              <span className="flex-1" />
              <button type="button" className={primaryButtonClass} disabled={loading || busySection !== null || !dirty.resources} onClick={() => void save('resources')}>
                {busySection === 'resources' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {t('admin.upstream.supplier.resources.save')}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </SidePanel>
  );
}

function authTypePatch(authType: UpstreamSupplierAuthMethodInput['authType']): Partial<UpstreamSupplierAuthMethodInput> {
  return { authType, runtimeAuthConfig: authTransportConfig('bearer') };
}

function authTransportConfig(credentialTransport: 'bearer' | 'header' | 'query') {
  const credentialParameter = credentialTransport === 'header'
    ? 'x-api-key'
    : credentialTransport === 'query'
      ? 'key'
      : null;
  return { credentialTransport, credentialParameter, defaultHeaders: {} };
}

function updateAt<T>(items: T[], index: number, patch: Partial<T>): T[] {
  return items.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item);
}

function removeAt<T>(items: T[], index: number): T[] {
  return items.filter((_, itemIndex) => itemIndex !== index);
}

function emptyToNull(value: string): string | null {
  return value.trim() || null;
}

/** 下拉多选触发按钮内最多平铺展示的已选标签数，超出部分折叠为 +N */
const MAX_VISIBLE_VENDOR_TAGS = 3;

/** 官方 vendor 下拉多选：点击展开勾选面板（checkbox 多选），已选 vendor 显示为可删除标签 */
function VendorMultiSelect({ vendors, value, onChange, placeholder }: { vendors: { vendorCode: string; label: string }[]; value: string[]; onChange: (next: string[]) => void; placeholder: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  // 点击组件外部时收起下拉面板
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  const selected = value
    .map((code) => vendors.find((vendor) => vendor.vendorCode === code))
    .filter((vendor): vendor is { vendorCode: string; label: string } => Boolean(vendor));
  const toggle = (vendorCode: string) => {
    onChange(value.includes(vendorCode) ? value.filter((item) => item !== vendorCode) : [...value, vendorCode]);
  };
  const remove = (vendorCode: string) => {
    onChange(value.filter((item) => item !== vendorCode));
  };

  return (
    <div ref={rootRef} className="relative min-w-0 flex-1">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className={`flex h-9 w-full min-w-0 items-center gap-1.5 rounded-md border px-2.5 text-left text-sm transition ${open ? 'border-lobster-500 ring-2 ring-lobster-500/15' : 'border-slate-300 hover:border-slate-400 dark:border-white/10 dark:hover:border-white/20'} ${selected.length > 0 ? 'bg-white text-slate-900 dark:bg-white/5 dark:text-white' : 'text-slate-400 dark:text-slate-500'}`}
      >
        {selected.length > 0 ? (
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
            {selected.slice(0, MAX_VISIBLE_VENDOR_TAGS).map((vendor) => (
              <span key={vendor.vendorCode} className="inline-flex max-w-full items-center gap-1 rounded-full bg-lobster-50 px-1.5 py-0.5 text-xs font-medium text-lobster-700 dark:bg-lobster-500/10 dark:text-lobster-200">
                <span className="min-w-0 truncate">{vendor.label}</span>
                <button
                  type="button"
                  title={t('admin.upstream.supplier.endpoints.vendors.remove', { vendor: vendor.label })}
                  aria-label={t('admin.upstream.supplier.endpoints.vendors.remove', { vendor: vendor.label })}
                  className="shrink-0 rounded-full transition-colors hover:text-red-500"
                  onClick={(event) => { event.stopPropagation(); remove(vendor.vendorCode); }}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            {selected.length > MAX_VISIBLE_VENDOR_TAGS ? <span className="shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">+{selected.length - MAX_VISIBLE_VENDOR_TAGS}</span> : null}
          </span>
        ) : (
          <span className="truncate">{placeholder}</span>
        )}
        <ChevronDown className={`ml-auto h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open ? (
        <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-md border border-slate-200 bg-white p-1 shadow-lg dark:border-white/10 dark:bg-[#171717]">
          {vendors.map((vendor) => {
            const checked = value.includes(vendor.vendorCode);
            return (
              <label key={vendor.vendorCode} className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm transition-colors ${checked ? 'bg-lobster-50 text-lobster-700 dark:bg-lobster-500/10 dark:text-lobster-200' : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-white/5'}`}>
                <input type="checkbox" className="h-4 w-4 shrink-0 accent-lobster-600" checked={checked} onChange={() => toggle(vendor.vendorCode)} />
                <span className="min-w-0 truncate">{vendor.label}</span>
                <span className="ml-auto shrink-0 font-mono text-[10px] text-slate-400 dark:text-slate-500">{vendor.vendorCode}</span>
              </label>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
