import {
  getCloudRouterAppSdkClient,
  readApiRecord,
  readNullableString,
  readRecordArray,
  readString,
  readStringArray,
  type ApiRecord,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import {
  pricingModelMembershipKeys,
  type PricingGroupOption,
  type PricingGroupSupportedModels,
} from '../types/pricingGroup';

/** 一次读取的公开分组数量（接口上限 200）。 */
const PRICING_GROUP_PAGE_SIZE = 200;

/** 分页拉取上限：200 页 × 200 条 = 4 万分组，远超任何部署的实际分组规模。 */
const PRICING_GROUP_MAX_PAGES = 200;

/**
 * 读取价格页分组筛选所需的公开账号分组（含标签、销售倍率、厂商/模态作用域，
 * 以及声明的支持范围 `supportedVendors` / `supportedModels`——每个模型行据此
 * 过滤出真正支持它的分组）。
 *
 * 价格页是公开页面，数据来自 app-api 的 `/ai/routing/account_groups`
 * （会话内可见的公开分组）。按 `pageInfo.hasMore` 逐页拉齐全部分组，避免只读
 * 第一页导致后页分组缺失、过滤不完整。归一化时只保留 `enabled` 可用分组，
 * 停用/未知状态分组不进入筛选与模型行分组卡片。读取失败时由页面向用户
 * 降级提示，不影响官方价格。
 */
export async function fetchPricingGroups(signal?: AbortSignal): Promise<PricingGroupOption[]> {
  const client = getCloudRouterAppSdkClient();
  const records: ApiRecord[] = [];
  for (let page = 1; page <= PRICING_GROUP_MAX_PAGES; page += 1) {
    const result = await client.ai.routing.accountGroups.list(
      { page, pageSize: PRICING_GROUP_PAGE_SIZE },
      { signal },
    );
    const record = readApiRecord(result);
    const items = readRecordArray(record, 'items');
    records.push(...items);
    if (items.length === 0) break;
    const pageInfo = readApiRecord(record.pageInfo);
    const hasMore = readString(pageInfo, 'hasMore') === 'true';
    if (!hasMore && items.length < PRICING_GROUP_PAGE_SIZE) break;
    if (!hasMore && pageInfoHasTotal(records.length, pageInfo)) break;
  }
  return normalizePricingGroups(records);
}

/**
 * 读取按模型查询的账号分组成员关系（后端权威口径）。
 *
 * 价格页此前只按分组自声明的支持范围（`supportedVendors`/`supportedModels`，
 * 未声明 = 不限）推导「哪些分组支持这个模型」，未声明的分组因此出现在每个
 * 模型行上。权威答案在服务端的模型分组目录
 * （`GET /ai/routing/model_group_catalog` → `ModelGroupRoutingIndex::
 * groups_for_model`）：模态、模型黑名单、声明支持范围与可调用账号可达性
 * 全部通过才算数，与模型重新按模型 ID 查询的语义一致。
 *
 * 该接口要求登录会话（组织成员面），匿名访客会失败——失败即成员关系为空，
 * 价格页模型行不显示分组卡片（不按声明兜底）。返回 `拼写键 → 分组 code 列表`，
 * 拼写键由 {@link pricingModelMembershipKeys} 展开（catalog key / 裸模型 id /
 * `vendor/model`），与价格行端的查找共用同一套规则。
 */
export async function fetchPricingModelGroupMembership(
  signal?: AbortSignal,
): Promise<Map<string, string[]>> {
  const client = getCloudRouterAppSdkClient();
  const result = await client.ai.routing.modelGroupCatalog.retrieve({}, { signal });
  return normalizePricingModelGroupMembership(result);
}

/**
 * 把模型分组目录（模态 → 厂商 → 模型 → 分组）归一化为成员关系表。
 * 纯函数，便于单测覆盖脏数据；无法解析的条目跳过而不是中断整页。
 */
export function normalizePricingModelGroupMembership(catalog: unknown): Map<string, string[]> {
  const membership = new Map<string, Set<string>>();
  const root = readApiRecord(catalog);
  const modalitiesRecord = readRecordArray(root, 'modalities').length > 0
    ? root
    : readApiRecord(root.item);
  for (const modality of readRecordArray(modalitiesRecord, 'modalities')) {
    for (const vendor of readRecordArray(modality, 'vendors')) {
      const vendorCode = readString(vendor, 'vendorCode').trim().toLowerCase();
      for (const model of readRecordArray(vendor, 'models')) {
        const modelVendor = readString(model, 'vendorCode').trim().toLowerCase() || vendorCode;
        const spellings = new Set<string>([
          ...pricingModelMembershipKeys(readString(model, 'catalogKey'), modelVendor),
          ...pricingModelMembershipKeys(readString(model, 'model'), modelVendor),
        ]);
        if (spellings.size === 0) continue;
        const codes = readRecordArray(model, 'groups')
          .map((group) => readString(group, 'groupCode').trim())
          .filter((code) => code.length > 0);
        if (codes.length === 0) continue;
        for (const spelling of spellings) {
          const bucket = membership.get(spelling) ?? new Set<string>();
          for (const code of codes) bucket.add(code);
          membership.set(spelling, bucket);
        }
      }
    }
  }
  return new Map([...membership].map(([key, codes]) => [key, [...codes]]));
}

/** `pageInfo.totalItems` 已拉齐时停止翻页（旧响应缺少 `hasMore` 时的兜底）。 */
function pageInfoHasTotal(collected: number, pageInfo: ApiRecord): boolean {
  const total = Number.parseInt(readString(pageInfo, 'totalItems'), 10);
  return Number.isFinite(total) && total >= 0 && collected >= total;
}

/**
 * 把接口记录规范化为分组筛选项：只保留可用（`enabled`）且有 code 的分组，
 * 按 code 去重。纯函数，便于单测覆盖脏数据的降级行为。
 */
export function normalizePricingGroups(records: readonly ApiRecord[]): PricingGroupOption[] {
  const groups = new Map<string, PricingGroupOption>();
  for (const record of records) {
    const code = readString(record, 'groupCode').trim();
    if (code.length === 0 || groups.has(code)) {
      continue;
    }
    // 价格页只展示可用状态的分组：接口无 status 查询参数（后端剔除停用行），
    // 前端仍按白名单收口——非 `enabled`（停用、缺失或未知状态）一律丢弃，
    // 否则会筛出没有任何在线服务的空分组。
    if (readString(record, 'status').trim().toLowerCase() !== 'enabled') {
      continue;
    }
    const name = readString(record, 'groupName').trim() || code;
    const saleMultiplier = readNullableString(record, 'saleMultiplier')?.trim();
    groups.set(code, {
      code,
      name,
      tags: uniqueValues(readStringArray(record, 'tags')),
      ...(saleMultiplier && saleMultiplier.length > 0 ? { saleMultiplier } : {}),
      vendorCode: (readNullableString(record, 'vendorCode') ?? '').trim().toLowerCase(),
      modalities: uniqueValues(readStringArray(record, 'modalities').map((value) => value.trim().toLowerCase())),
      supportedVendors: uniqueValues(
        readStringArray(record, 'supportedVendors').map((value) => value.toLowerCase()),
      ),
      supportedModels: normalizeSupportedModels(record),
    });
  }
  return [...groups.values()].sort(
    (left, right) => left.name.localeCompare(right.name) || left.code.localeCompare(right.code),
  );
}

/**
 * 规范化 `supportedModels`（`{vendorCode, models[]}` 列表）。
 *
 * 合并语义与后端 `AccountGroupSupportScope::new` 完全一致：同一 vendor 出现
 * 多行时把模型取并集；并集为空才表示「供应此 vendor 的全部模型」。
 * `models` 为空是**有意义**的声明，因此空数组必须保留，不能当成"没配置"丢弃。
 */
function normalizeSupportedModels(record: ApiRecord): PricingGroupSupportedModels {
  const merged = new Map<string, Set<string>>();
  for (const entry of readRecordArray(record, 'supportedModels')) {
    const vendorCode = readString(entry, 'vendorCode').trim().toLowerCase();
    if (vendorCode.length === 0) continue;
    const models = merged.get(vendorCode) ?? new Set<string>();
    for (const model of readStringArray(entry, 'models')) {
      const normalized = model.trim().toLowerCase();
      if (normalized.length > 0) models.add(normalized);
    }
    merged.set(vendorCode, models);
  }
  return Object.fromEntries([...merged].map(([vendorCode, models]) => [vendorCode, [...models]]));
}

function uniqueValues(values: readonly string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter((value) => value.length > 0))];
}
