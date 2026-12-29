import { createIdempotencyParams } from '@sdkwork/cloudroutes-pc-commons/idempotency';
import {
  getCloudRouterBackendSdkClient,
  getModelsBackendSdkClient,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';
import type {
  AiUpstreamAccountGroupsListParams,
  AiUpstreamAccountsCredentialsListParams,
  AiUpstreamAccountsListParams,
  AiUpstreamSuppliersListParams,
  CreateUpstreamAccountCredentialRequest,
  CreateUpstreamAccountGroupRequest,
  CreateUpstreamAccountRequest,
  CreateUpstreamSupplierRequest,
  ExplainUpstreamAccountGroupRouteRequest,
  InitializeDefaultUpstreamAccountsRequest,
  InitializeOfficialUpstreamAccountGroupsRequest,
  ReplaceUpstreamAccountGroupMembersRequest,
  ReplaceUpstreamAccountGroupResourcePricesRequest,
  ReplaceUpstreamAccountGroupResourcesRequest,
  ReplaceUpstreamAccountResourcesRequest,
  ReplaceUpstreamSupplierAuthMethodsRequest,
  ReplaceUpstreamSupplierEndpointsRequest,
  ReactivateUpstreamAccountCredentialRequest,
  ReplaceUpstreamSupplierResourcesRequest,
  UpdateUpstreamAccountGroupRequest,
  UpdateUpstreamAccountRequest,
  UpdateUpstreamSupplierRequest,
  UpstreamAccount,
  UpstreamAccountGroup,
  UpstreamAccountGroupInitializationPreviewRequest,
  UpstreamAccountGroupInitializationPreviewResponse,
  UpstreamAccountGroupModelListEntry,
  CreateUpstreamAccountGroupTagRequest,
  DiscoverUpstreamAccountModelsRequest,
  DiscoverUpstreamAccountModelsResponse,
  UpdateUpstreamAccountGroupTagRequest,
  UpstreamResourceCatalogResponse,
  UpstreamSupplier,
  VerifyUpstreamAccountRequest,
} from '@sdkwork/cloudrouter-pc-admin-core/sdk';

export async function fetchUpstreamResourceCatalog(): Promise<UpstreamResourceCatalogResponse> {
  return getCloudRouterBackendSdkClient().ai.upstreamResourceCatalog.retrieve();
}

type BackendPricingService = ReturnType<typeof getCloudRouterBackendSdkClient>['pricing'];
export type OfficialPricingRateItem = Awaited<ReturnType<BackendPricingService['officialRates']['list']>>['items'][number];
export type PriceSettingResolution = Awaited<ReturnType<BackendPricingService['priceSettings']['retrieve']>>;

/**
 * 官方价目（模型/计量/峰谷变体）分页读取。
 *
 * 分组计费测试与「运行中的模型」价格展示都需要官方基准价；这里只暴露只读查询，
 * 不绕过生成 SDK 的定价服务。
 */
export async function listOfficialPricingRates(params?: Parameters<BackendPricingService['officialRates']['list']>[0]) {
  return getCloudRouterBackendSdkClient().pricing.officialRates.list(params);
}

/** 按官方费率锚点 + 时间解析生效客户单价（与运行时同一套规则选择器）。 */
export async function resolvePricingPriceSetting(
  params: Parameters<BackendPricingService['priceSettings']['retrieve']>[0],
): Promise<PriceSettingResolution> {
  return getCloudRouterBackendSdkClient().pricing.priceSettings.retrieve(params);
}

/**
 * Token Bank 算力积分换算配置。
 *
 * 后端只暴露基准币种积分单价与各币种汇率；这里做防御性归一化，
 * 配置缺失（未初始化、字段为空）返回 null，由计费测试显示“未配置”，
 * 而不是把积分伪装成 0。
 */
export async function fetchTokenBankPointsSettings() {
  const raw = await getCloudRouterBackendSdkClient().recharges.settings.retrieve();
  const record = raw as unknown as Record<string, unknown>;
  const basePointsPerCny = typeof record.basePointsPerCny === 'string' ? record.basePointsPerCny.trim() : '';
  if (!basePointsPerCny) return null;
  const baseCurrencyCode = typeof record.baseCurrencyCode === 'string' && record.baseCurrencyCode.trim()
    ? record.baseCurrencyCode.trim().toUpperCase()
    : 'CNY';
  const currencyToCnyRates: Record<string, string> = {};
  const rawRates = record.currencyToCnyRates;
  if (rawRates && typeof rawRates === 'object') {
    for (const [currency, rate] of Object.entries(rawRates as Record<string, unknown>)) {
      if (typeof rate === 'string' && rate.trim()) {
        currencyToCnyRates[currency.trim().toUpperCase()] = rate.trim();
      }
    }
  }
  return { baseCurrencyCode, basePointsPerCny, currencyToCnyRates };
}

export async function listUpstreamSuppliers(query: AiUpstreamSuppliersListParams = {}) {
  return getCloudRouterBackendSdkClient().ai.upstreamSuppliers.list(query);
}

export async function getUpstreamSupplier(supplierId: string) {
  return getCloudRouterBackendSdkClient().ai.upstreamSuppliers.retrieve(supplierId);
}

export async function createUpstreamSupplier(input: CreateUpstreamSupplierRequest) {
  return getCloudRouterBackendSdkClient().ai.upstreamSuppliers.create(
    input,
    createIdempotencyParams('create-upstream-supplier'),
  );
}

export async function initializeUpstreamSuppliers() {
  return getCloudRouterBackendSdkClient().ai.upstreamSuppliers.initialize();
}

export async function updateUpstreamSupplier(
  supplier: UpstreamSupplier,
  input: UpdateUpstreamSupplierRequest,
) {
  return getCloudRouterBackendSdkClient().ai.upstreamSuppliers.update(
    supplier.id,
    input,
    { ifMatch: supplier.version },
  );
}

export async function deleteUpstreamSupplier(supplier: UpstreamSupplier) {
  return getCloudRouterBackendSdkClient().ai.upstreamSuppliers.delete(
    supplier.id,
    { ifMatch: supplier.version },
  );
}

export async function listUpstreamSupplierEndpoints(supplierId: string) {
  const response = await getCloudRouterBackendSdkClient().ai.upstreamSuppliers.endpoints.list(supplierId);
  return response.items;
}

export async function updateUpstreamSupplierEndpoints(
  supplier: UpstreamSupplier,
  input: ReplaceUpstreamSupplierEndpointsRequest,
) {
  return getCloudRouterBackendSdkClient().ai.upstreamSuppliers.endpoints.update(
    supplier.id,
    input,
    { ifMatch: supplier.version },
  );
}

export async function listUpstreamSupplierAuthMethods(supplierId: string) {
  const response = await getCloudRouterBackendSdkClient().ai.upstreamSuppliers.authMethods.list(supplierId);
  return response.items;
}

export async function updateUpstreamSupplierAuthMethods(
  supplier: UpstreamSupplier,
  input: ReplaceUpstreamSupplierAuthMethodsRequest,
) {
  return getCloudRouterBackendSdkClient().ai.upstreamSuppliers.authMethods.update(
    supplier.id,
    input,
    { ifMatch: supplier.version },
  );
}

export async function listUpstreamSupplierResources(supplierId: string) {
  const response = await getCloudRouterBackendSdkClient().ai.upstreamSuppliers.resources.list(supplierId);
  return response.items;
}

export async function updateUpstreamSupplierResources(
  supplier: UpstreamSupplier,
  input: ReplaceUpstreamSupplierResourcesRequest,
) {
  return getCloudRouterBackendSdkClient().ai.upstreamSuppliers.resources.update(
    supplier.id,
    input,
    { ifMatch: supplier.version },
  );
}

export async function listUpstreamAccounts(query: AiUpstreamAccountsListParams = {}) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccounts.list(query);
}

export async function getUpstreamAccount(accountId: string) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccounts.retrieve(accountId);
}

export async function createUpstreamAccount(input: CreateUpstreamAccountRequest) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccounts.create(
    input,
    createIdempotencyParams('create-upstream-account'),
  );
}

export async function updateUpstreamAccount(
  account: UpstreamAccount,
  input: UpdateUpstreamAccountRequest,
) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccounts.update(
    account.id,
    input,
    { ifMatch: account.version },
  );
}

export async function deleteUpstreamAccount(account: UpstreamAccount) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccounts.delete(
    account.id,
    { ifMatch: account.version },
  );
}

export async function listUpstreamAccountCredentials(
  accountId: string,
  query: AiUpstreamAccountsCredentialsListParams = {},
) {
  const response = await getCloudRouterBackendSdkClient().ai.upstreamAccounts.credentials.list(
    accountId,
    query,
  );
  return response.items;
}

export async function createUpstreamAccountCredential(
  accountId: string,
  input: CreateUpstreamAccountCredentialRequest,
) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccounts.credentials.create(
    accountId,
    input,
    createIdempotencyParams('create-upstream-account-credential'),
  );
}

export async function deleteUpstreamAccountCredential(accountId: string, credentialId: string) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccounts.credentials.delete(
    accountId,
    credentialId,
  );
}

/**
 * 读取单条凭据的明文密钥，供管理面编辑场景显式回填。
 *
 * 明文只在这条显式路径上被解密下发；`listUpstreamAccountCredentials` 恒只返回
 * `maskedLabel`，调用方不要把明文写进列表状态或日志。
 */
export async function revealUpstreamAccountCredentialSecret(
  accountId: string,
  credentialId: string,
) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccounts.credentials.secrets.retrieve(
    accountId,
    credentialId,
  );
}

/**
 * 服务端重激活凭据：把停用凭据的密钥克隆为新的启用行（源行保留作审计）。
 */
export async function reactivateUpstreamAccountCredential(
  accountId: string,
  credentialId: string,
  input: ReactivateUpstreamAccountCredentialRequest,
) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccounts.credentials.reactivate(
    accountId,
    credentialId,
    input,
    createIdempotencyParams('reactivate-upstream-account-credential'),
  );
}

export async function listUpstreamAccountResources(accountId: string) {
  const response = await getCloudRouterBackendSdkClient().ai.upstreamAccounts.resources.list(accountId);
  return response.items;
}

export async function updateUpstreamAccountResources(
  account: UpstreamAccount,
  input: ReplaceUpstreamAccountResourcesRequest,
) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccounts.resources.update(
    account.id,
    input,
    { ifMatch: account.version },
  );
}

export async function discoverUpstreamAccountModels(
  input: DiscoverUpstreamAccountModelsRequest,
): Promise<DiscoverUpstreamAccountModelsResponse> {
  return getCloudRouterBackendSdkClient().ai.upstreamAccounts.discoverModels(input);
}

export async function verifyUpstreamAccount(
  accountId: string,
  input: VerifyUpstreamAccountRequest,
) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccounts.verify(accountId, input);
}

export async function fetchModelProviderSettings() {
  return getCloudRouterBackendSdkClient().ai.modelProviderSettings.retrieve();
}

export async function updateModelProviderSettings(input: {
  readonly downloadStrategy: 'organization_pool' | 'per_upstream';
}) {
  return getCloudRouterBackendSdkClient().ai.modelProviderSettings.update(input);
}

export async function listUpstreamAccountGroups(query: AiUpstreamAccountGroupsListParams = {}) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccountGroups.list(query);
}

export async function getUpstreamAccountGroup(accountGroupId: string) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccountGroups.retrieve(accountGroupId);
}

export async function createUpstreamAccountGroup(input: CreateUpstreamAccountGroupRequest) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccountGroups.create(
    input,
    createIdempotencyParams('create-upstream-account-group'),
  );
}

export async function updateUpstreamAccountGroup(
  accountGroup: UpstreamAccountGroup,
  input: UpdateUpstreamAccountGroupRequest,
) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccountGroups.update(
    accountGroup.id,
    input,
    { ifMatch: accountGroup.version },
  );
}

export async function deleteUpstreamAccountGroup(accountGroup: UpstreamAccountGroup) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccountGroups.delete(
    accountGroup.id,
    { ifMatch: accountGroup.version },
  );
}

export async function listUpstreamAccountGroupMembers(accountGroupId: string) {
  const response = await getCloudRouterBackendSdkClient().ai.upstreamAccountGroups.members.list(accountGroupId);
  return response.items;
}

export async function updateUpstreamAccountGroupMembers(
  accountGroup: UpstreamAccountGroup,
  input: ReplaceUpstreamAccountGroupMembersRequest,
) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccountGroups.members.update(
    accountGroup.id,
    input,
    { ifMatch: accountGroup.version },
  );
}

/// Loads the per-resource prices an account group defines.
///
/// The admin price table is rendered from this layer, so a resource absent from
/// the list still inherits the group multiplier and must stay visibly
/// unpriced instead of disappearing from the editor.
export async function listUpstreamAccountGroupPrices(accountGroupId: string) {
  const response = await getCloudRouterBackendSdkClient().ai.upstreamAccountGroups.prices.list(
    accountGroupId,
  );
  return response.items;
}

/// Replaces the whole price set of one account group atomically.
///
/// `ifMatch` carries the group entity version the editor loaded, so a
/// concurrent edit is rejected instead of silently overwriting it.
export async function updateUpstreamAccountGroupPrices(
  accountGroupId: string,
  input: ReplaceUpstreamAccountGroupResourcePricesRequest,
  ifMatch: string,
) {
  const response = await getCloudRouterBackendSdkClient().ai.upstreamAccountGroups.prices.update(
    accountGroupId,
    input,
    { ifMatch },
  );
  return response.items;
}
export async function listUpstreamAccountGroupResources(accountGroupId: string) {
  const response = await getCloudRouterBackendSdkClient().ai.upstreamAccountGroups.resources.list(accountGroupId);
  return response.items;
}

export async function updateUpstreamAccountGroupResources(
  accountGroup: UpstreamAccountGroup,
  input: ReplaceUpstreamAccountGroupResourcesRequest,
) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccountGroups.resources.update(
    accountGroup.id,
    input,
    { ifMatch: accountGroup.version },
  );
}

/// Previews the support range a Vendor selection initializes.
///
/// Read-only on the server: models the operator already removed are passed
/// back in `existingModels` and stay removed, so the catalog only fills in what
/// they have not seen yet.
export async function previewUpstreamAccountGroupInitialization(
  input: UpstreamAccountGroupInitializationPreviewRequest,
): Promise<UpstreamAccountGroupInitializationPreviewResponse> {
  return getCloudRouterBackendSdkClient().ai.upstreamAccountGroups.initializationPreview(input);
}

/**
 * Initializes one vendor's models in the sdkwork-models catalog.
 *
 * The standalone Cloud Router backend already composes the sdkwork-models
 * management router, so the generated models SDK reaches the same endpoint
 * without a Cloud Router-specific proxy contract. Scoping the sync to one
 * vendor keeps unrelated catalog vendors untouched.
 */
export async function initializeUpstreamAccountGroupVendorModels(vendorCode: string) {
  return getModelsBackendSdkClient().ai.models.sync({
    source: 'sdkwork_models',
    mode: 'vendor_refresh',
    vendorCodes: [vendorCode.trim()],
    force: true,
  });
}

export async function initializeDefaultUpstreamAccounts(
  input: InitializeDefaultUpstreamAccountsRequest = {},
) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccounts.initializeDefaults(input);
}

export async function initializeOfficialUpstreamAccountGroups(
  input: InitializeOfficialUpstreamAccountGroupsRequest = {},
) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccountGroups.initializeOfficial(input);
}

export async function explainUpstreamAccountGroupRoute(
  accountGroupId: string,
  input: ExplainUpstreamAccountGroupRouteRequest,
) {
  return getCloudRouterBackendSdkClient().ai.upstreamAccountGroups.explain(accountGroupId, input);
}

export const upstreamService = {
  fetchResourceCatalog: fetchUpstreamResourceCatalog,
  suppliers: {
    list: listUpstreamSuppliers,
    retrieve: getUpstreamSupplier,
    create: createUpstreamSupplier,
    initialize: initializeUpstreamSuppliers,
    update: updateUpstreamSupplier,
    delete: deleteUpstreamSupplier,
    listEndpoints: listUpstreamSupplierEndpoints,
    replaceEndpoints: updateUpstreamSupplierEndpoints,
    listAuthMethods: listUpstreamSupplierAuthMethods,
    replaceAuthMethods: updateUpstreamSupplierAuthMethods,
    listResources: listUpstreamSupplierResources,
    replaceResources: updateUpstreamSupplierResources,
  },
  accounts: {
    list: listUpstreamAccounts,
    retrieve: getUpstreamAccount,
    create: createUpstreamAccount,
    initializeDefaults: initializeDefaultUpstreamAccounts,
    update: updateUpstreamAccount,
    delete: deleteUpstreamAccount,
    listCredentials: listUpstreamAccountCredentials,
    createCredential: createUpstreamAccountCredential,
    deleteCredential: deleteUpstreamAccountCredential,
    revealCredentialSecret: revealUpstreamAccountCredentialSecret,
    reactivateCredential: reactivateUpstreamAccountCredential,
    listResources: listUpstreamAccountResources,
    replaceResources: updateUpstreamAccountResources,
    verify: verifyUpstreamAccount,
  },
  accountGroups: {
    list: listUpstreamAccountGroups,
    retrieve: getUpstreamAccountGroup,
    create: createUpstreamAccountGroup,
    update: updateUpstreamAccountGroup,
    delete: deleteUpstreamAccountGroup,
    listMembers: listUpstreamAccountGroupMembers,
    replaceMembers: updateUpstreamAccountGroupMembers,
    listResources: listUpstreamAccountGroupResources,
    replaceResources: updateUpstreamAccountGroupResources,
    listPrices: listUpstreamAccountGroupPrices,
    replacePrices: updateUpstreamAccountGroupPrices,
    previewInitialization: previewUpstreamAccountGroupInitialization,
    initializeVendorModels: initializeUpstreamAccountGroupVendorModels,
    initializeOfficial: initializeOfficialUpstreamAccountGroups,
    explain: explainUpstreamAccountGroupRoute,
  },
  /** Tag dictionary: the tenant-owned set of account-group labels. */
  accountGroupTags: {
    list: listUpstreamAccountGroupTags,
    create: createUpstreamAccountGroupTag,
    update: updateUpstreamAccountGroupTag,
    delete: deleteUpstreamAccountGroupTag,
  },
};

/**
 * One tag dictionary row as the UI consumes it.
 *
 * The generated SDK types this field as `unknown` on the list response and wraps
 * create/update results in an envelope, so the shape is declared here instead of
 * casting at every call site. `labelI18n` stays the serialized JSON string the
 * backend stores.
 */
export interface AccountGroupTagRecord {
  id: string;
  uuid: string;
  tagCode: string;
  labelI18n: string;
  colorToken: string;
  sortOrder: number;
  system: boolean;
  status: number;
  version: string;
  updatedAt: string;
}

function readTagRecord(value: unknown): AccountGroupTagRecord {
  const record = (value ?? {}) as Partial<AccountGroupTagRecord>;
  return {
    id: String(record.id ?? ''),
    uuid: String(record.uuid ?? ''),
    tagCode: String(record.tagCode ?? ''),
    labelI18n: typeof record.labelI18n === 'string' ? record.labelI18n : '{}',
    colorToken: String(record.colorToken ?? 'slate'),
    sortOrder: Number(record.sortOrder ?? 100),
    system: Boolean(record.system),
    status: Number(record.status ?? 1),
    version: String(record.version ?? '0'),
    updatedAt: String(record.updatedAt ?? ''),
  };
}

/**
 * In-flight/short-lived cache for the tag dictionary.
 *
 * The dictionary is read by the group list, the accounts page and each open
 * dialog; without sharing, opening one screen issued three identical requests.
 * The promise is cached (not the result) so concurrent mounts join one call, and
 * the entry is dropped once it settles: a later mount re-reads instead of showing
 * a stale dictionary after an operator renames a tag.
 */
let accountGroupTagsInFlight: Promise<AccountGroupTagRecord[]> | null = null;

/** Drops the shared dictionary promise so the next read hits the server. */
export function invalidateUpstreamAccountGroupTags(): void {
  accountGroupTagsInFlight = null;
}

/**
 * Lists the account-group tag dictionary.
 *
 * The endpoint is unpaged. `includeDisabled` is passed through rather than
 * always-on: the console always wants retired entries so a group still carrying
 * one renders its label instead of a raw code.
 */
export async function listUpstreamAccountGroupTags(
  includeDisabled = true,
): Promise<AccountGroupTagRecord[]> {
  if (accountGroupTagsInFlight) return accountGroupTagsInFlight;
  const request = (async () => {
    const response = await getCloudRouterBackendSdkClient().ai.upstreamAccountGroupTags.list({
      includeDisabled,
    });
    const items = (response as { items?: unknown }).items;
    return Array.isArray(items) ? items.map(readTagRecord) : [];
  })();
  accountGroupTagsInFlight = request;
  try {
    return await request;
  } finally {
    // Always release, success or failure: a failed read must be retryable.
    if (accountGroupTagsInFlight === request) accountGroupTagsInFlight = null;
  }
}

export async function createUpstreamAccountGroupTag(
  input: CreateUpstreamAccountGroupTagRequest,
): Promise<AccountGroupTagRecord> {
  const response = await getCloudRouterBackendSdkClient().ai.upstreamAccountGroupTags.create(
    input,
    createIdempotencyParams('create-upstream-account-group-tag'),
  );
  invalidateUpstreamAccountGroupTags();
  return readTagRecord((response as { data?: unknown }).data);
}

export async function updateUpstreamAccountGroupTag(
  tag: AccountGroupTagRecord,
  input: UpdateUpstreamAccountGroupTagRequest,
): Promise<AccountGroupTagRecord> {
  const response = await getCloudRouterBackendSdkClient().ai.upstreamAccountGroupTags.update(
    tag.id,
    input,
    { ifMatch: tag.version },
  );
  invalidateUpstreamAccountGroupTags();
  return readTagRecord((response as { data?: unknown }).data);
}

export async function deleteUpstreamAccountGroupTag(tag: AccountGroupTagRecord): Promise<void> {
  await getCloudRouterBackendSdkClient().ai.upstreamAccountGroupTags.delete(
    tag.id,
    { ifMatch: tag.version },
  );
  invalidateUpstreamAccountGroupTags();
}
