import {
  getCloudRouterAppSdkClient,
  readApiRecord,
  readNullableString,
  readRecordArray,
  readString,
  readStringArray,
  type ApiRecord,
} from '@sdkwork/cloudroutes-pc-commons/runtime';
import type { PricingGroupOption, PricingGroupSupportedModels } from '../types/pricingGroup';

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
 * 第一页导致后页分组缺失、过滤不完整。读取失败时由页面向用户降级提示，
 * 不影响官方价格。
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

/** `pageInfo.totalItems` 已拉齐时停止翻页（旧响应缺少 `hasMore` 时的兜底）。 */
function pageInfoHasTotal(collected: number, pageInfo: ApiRecord): boolean {
  const total = Number.parseInt(readString(pageInfo, 'totalItems'), 10);
  return Number.isFinite(total) && total >= 0 && collected >= total;
}

/**
 * 把接口记录规范化为分组筛选项：跳过停用/无 code 的分组，按 code 去重。
 * 纯函数，便于单测覆盖脏数据的降级行为。
 */
export function normalizePricingGroups(records: readonly ApiRecord[]): PricingGroupOption[] {
  const groups = new Map<string, PricingGroupOption>();
  for (const record of records) {
    const code = readString(record, 'groupCode').trim();
    if (code.length === 0 || groups.has(code)) {
      continue;
    }
    // 停用分组不参与价格页筛选，否则会筛出没有任何在线服务的空分组。
    if (readString(record, 'status').trim().toLowerCase() === 'disabled') {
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
