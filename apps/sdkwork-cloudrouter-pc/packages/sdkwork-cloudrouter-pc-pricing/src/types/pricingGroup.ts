import type { OfficialPricingRate, PricingCategoryCode } from './pricing';

/**
 * 账号分组标签字典（与后端 `SUPPORTED_TAGS` 保持一致）。
 * 价格页的分组筛选与 admin 分组编辑共用同一套标签 code。
 */
export const PRICING_GROUP_TAG_CODES = [
  'stable',
  'hot',
  'recommended',
  'promotion',
  'new',
  'premium',
  'high_value',
  'official',
  'beta',
  'limited',
] as const;

export type PricingGroupTagCode = (typeof PRICING_GROUP_TAG_CODES)[number];

/** 分组可承载的模态（后端 `SUPPORTED_MODALITIES`）。 */
export type PricingGroupModality = 'text' | 'image' | 'video' | 'audio' | 'music';

/**
 * 一个分组对某个 vendor 的模型支持声明（`{vendorCode: models[]}`）。
 * **空数组表示该分组供应此 vendor 的全部模型**，与后端
 * `AccountGroupSupportScope` 的语义一致，不能当作"未配置"丢弃。
 */
export type PricingGroupSupportedModels = Record<string, readonly string[]>;

/**
 * 价格页可用的公开账号分组。
 *
 * 价格页价格来自官方费率（按资源聚合），并不直接携带账号分组维度；分组通过
 * 「支持的 vendor + 该 vendor 下支持的模型」作用域映射到模型价格（见
 * {@link pricingGroupMatchesRate}），因此分组/标签筛选等价于
 * 「按分组可用范围筛选模型价格」。
 */
export interface PricingGroupOption {
  /** 分组 code，唯一标识（模型库分组 key 同一套 code）。 */
  code: string;
  /** 展示名，缺失时回退 code。 */
  name: string;
  /** 分组标签（可多个）。 */
  tags: string[];
  /** 销售倍率（如 "1.5"），仅展示。 */
  saleMultiplier?: string;
  /** 分组限定的厂商；空字符串表示不限厂商。 */
  vendorCode: string;
  /** 分组限定的模态；空数组表示不限模态。 */
  modalities: string[];
  /**
   * 分组声明的供应 vendor 集合（后端 `supported_vendors`，已小写去重）。
   * 空数组表示不声明 vendor 限制。
   */
  supportedVendors: string[];
  /**
   * 按 vendor 的模型支持声明（后端 `supported_models`，key 为小写 vendor code）。
   * 某 vendor 的值为空数组表示供应此 vendor 的全部模型；key 不存在表示未收窄。
   */
  supportedModels: PricingGroupSupportedModels;
}

/** 分组标签筛选项 + 分组数量。 */
export interface PricingGroupTagFacet {
  code: string;
  count: number;
}

/**
 * 价格页可见的分组类型（与后端 `ai_upstream_account_group.group_type`
 * 的 `mixed`/`llm`/`image`/`video`/`audio`/`music` 词表对齐）。
 *
 * 价格页拿到的是分组的模态声明，因此类型由模态集合归类：
 * `text` → LLM，`image` → 图片，`video` → 视频，`music` → 音乐，
 * `audio` → 语音；未声明模态（不限定适用范围）或跨多个模态的分组归为「混合」。
 */
export const PRICING_GROUP_TYPE_CODES = [
  'llm',
  'image',
  'video',
  'music',
  'voice',
  'mixed',
] as const;

export type PricingGroupTypeCode = (typeof PRICING_GROUP_TYPE_CODES)[number];

/** 模态 code → 分组类型。未列出的模态不参与归类（按「混合」处理）。 */
const MODALITY_GROUP_TYPES: Record<string, PricingGroupTypeCode> = {
  text: 'llm',
  image: 'image',
  video: 'video',
  music: 'music',
  audio: 'voice',
};

/** 分组类型筛选项 + 分组数量。 */
export interface PricingGroupTypeFacet {
  code: PricingGroupTypeCode;
  count: number;
}

/** 价格页当前的分组/标签筛选状态。 */
export interface PricingGroupSelection {
  /** 选中的分组类型；空数组表示不限类型。 */
  types: readonly PricingGroupTypeCode[];
  tags: readonly string[];
  groupCodes: readonly string[];
}

export const EMPTY_PRICING_GROUP_SELECTION: PricingGroupSelection = {
  types: [],
  tags: [],
  groupCodes: [],
};

/** 一个分组所属的类型：单模态按模态归类，多模态/未声明模态归为「混合」。 */
export function pricingGroupType(group: {
  modalities?: readonly string[] | null;
}): PricingGroupTypeCode {
  const modalities = new Set(
    (group.modalities ?? [])
      .map((value) => value.trim().toLowerCase())
      .filter((value) => value.length > 0),
  );
  if (modalities.size === 0) {
    return 'mixed';
  }
  const types = new Set<PricingGroupTypeCode>();
  for (const modality of modalities) {
    const type = MODALITY_GROUP_TYPES[modality];
    // 词表外的模态（例如未来新增的能力）不收窄成某种单模态，避免误判。
    if (type === undefined) {
      return 'mixed';
    }
    types.add(type);
  }
  if (types.size !== 1) {
    return 'mixed';
  }
  return [...types][0] ?? 'mixed';
}

/** 分组是否命中所选类型；未选类型时不做限制。 */
export function pricingGroupMatchesType(
  group: { modalities?: readonly string[] | null },
  types: readonly PricingGroupTypeCode[],
): boolean {
  if (types.length === 0) return true;
  return types.includes(pricingGroupType(group));
}

/** 按类型聚合可选分组数量（不含空类型）。 */
export function buildPricingGroupTypeFacets(
  groups: readonly PricingGroupOption[],
): PricingGroupTypeFacet[] {
  const counters = new Map<PricingGroupTypeCode, number>();
  for (const group of groups) {
    const type = pricingGroupType(group);
    counters.set(type, (counters.get(type) ?? 0) + 1);
  }
  return PRICING_GROUP_TYPE_CODES
    .filter((code) => (counters.get(code) ?? 0) > 0)
    .map((code) => ({ code, count: counters.get(code) ?? 0 }));
}

/**
 * 模态到价格分类的映射：分组声明的模态决定它能服务哪些价格分类。
 * `audio` 同时覆盖音频与音效。
 *
 * `text` 只映射到文本类主分类（LLM / 向量嵌入）。后端的 `other` 是兜底分类
 * （见 `official_pricing_catalog_read_store` 的 `CATEGORY_CODES_SQL`：操作类型
 * 与计量前缀都未命中时落入 `other`，TTS 字符计量等音频资源也在其中），`api`
 * 只是叠加在主分类之上的次级分类——两者都不是模态。把 `other`/`api` 归给
 * `text` 会让每个文本分组出现在每一个未归类模型上（截图回归：阿里云 TTS
 * 模型行下串出 DeepSeek 文本分组、阿里云文本分组），故不得包含。
 */
const MODALITY_CATEGORIES: Record<string, readonly PricingCategoryCode[]> = {
  text: ['llm', 'embedding'],
  image: ['image'],
  video: ['video'],
  audio: ['audio', 'sound'],
  music: ['music'],
};

/** 一条官方费率所属的价格分类（去掉聚合用的 `all`）。 */
export function pricingRateCategories(rate: OfficialPricingRate): string[] {
  return rate.groupCodes.filter((code) => code.trim() !== '' && code !== 'all');
}

/** 分组是否包含全部所选标签（AND 语义，与 admin 分组筛选一致）。 */
export function pricingGroupHasTags(group: { tags?: readonly string[] | null }, tags: readonly string[]): boolean {
  if (tags.length === 0) return true;
  return tags.every((tag) => group.tags?.includes(tag));
}

/** 按「分组数量」聚合标签，用于标签 chips 的计数。 */
export function buildPricingGroupTagFacets(
  groups: readonly PricingGroupOption[],
): PricingGroupTagFacet[] {
  const counters = new Map<string, number>();
  for (const group of groups) {
    for (const tag of new Set(group.tags)) {
      counters.set(tag, (counters.get(tag) ?? 0) + 1);
    }
  }
  return [...counters.entries()]
    .map(([code, count]) => ({ code, count }))
    .sort((left, right) => right.count - left.count || left.code.localeCompare(right.code));
}

/** 分组列表筛选条件：类型 + 标签（AND）+ 关键词（名称/code/标签）。 */
export interface PricingGroupFilterInput {
  query: string;
  tags: readonly string[];
  types: readonly PricingGroupTypeCode[];
}

/**
 * 分组列表筛选：先按分组类型、再按标签（AND）、最后按关键词收窄。
 * 关键词为空时只按类型与标签过滤。
 */
export function filterPricingGroups(
  groups: readonly PricingGroupOption[],
  input: PricingGroupFilterInput,
): PricingGroupOption[] {
  const normalizedQuery = input.query.trim().toLowerCase();
  return groups.filter((group) => {
    if (!pricingGroupMatchesType(group, input.types)) return false;
    if (!pricingGroupHasTags(group, input.tags)) return false;
    if (normalizedQuery.length === 0) return true;
    return [group.name, group.code, ...group.tags]
      .join(' ')
      .toLowerCase()
      .includes(normalizedQuery);
  });
}

/** 是否有生效中的分组筛选（类型、标签或具体分组）。 */
export function hasPricingGroupSelection(selection: PricingGroupSelection): boolean {
  return selection.types.length > 0 || selection.tags.length > 0 || selection.groupCodes.length > 0;
}

/**
 * 当前筛选命中的分组：先按类型收窄，再按标签收窄，最后按显式勾选的分组收窄。
 * 标签命中但未被勾选的分组在勾选列表为空时全部生效。
 */
export function resolveSelectedPricingGroups(
  groups: readonly PricingGroupOption[],
  selection: PricingGroupSelection,
): PricingGroupOption[] {
  const narrowed = groups.filter(
    (group) =>
      pricingGroupMatchesType(group, selection.types)
      && pricingGroupHasTags(group, selection.tags),
  );
  if (selection.groupCodes.length === 0) {
    return narrowed;
  }
  const selectedCodes = new Set(selection.groupCodes);
  return narrowed.filter((group) => selectedCodes.has(group.code));
}

/**
 * 分组的供应范围声明。三者都为空时是「未约束」——沿用历史行为，
 * 不做任何收窄（与后端 `AccountGroupSupportScope::is_unconstrained` 一致）。
 */
function pricingGroupHasSupplyDeclaration(group: PricingGroupOption): boolean {
  if (group.supportedVendors.length > 0) return true;
  if (Object.keys(group.supportedModels).length > 0) return true;
  return group.vendorCode.trim().length > 0;
}

/**
 * 一个模型的全部可匹配写法（小写）：原文、catalog key 全文、裸模型 id
 * （首个 `/` 之后与最后一个 `/` 之后两种剥离）、以及 `vendor/` 限定形式。
 * 与后端 `SupportedModelEntry::lists_model` 的 basename 等价 + 目录键等价，
 * 用于对齐管理端支持模型的写入习惯（裸名与 `vendor/model` 都会写入）。
 */
function modelSpellings(model: string, vendorCode: string): string[] {
  const normalized = model.trim().toLowerCase();
  if (normalized.length === 0) return [];
  const spellings = new Set<string>([normalized]);
  const firstSlash = normalized.indexOf('/');
  if (firstSlash >= 0 && firstSlash < normalized.length - 1) {
    spellings.add(normalized.slice(firstSlash + 1));
  }
  const bare = normalized.slice(normalized.lastIndexOf('/') + 1);
  if (bare.length > 0) {
    spellings.add(bare);
    if (vendorCode.length > 0) {
      spellings.add(`${vendorCode}/${bare}`);
    }
  }
  if (vendorCode.length > 0 && !normalized.startsWith(`${vendorCode}/`)) {
    spellings.add(`${vendorCode}/${normalized}`);
  }
  return [...spellings];
}

/** 分组供应声明的预归一化形态：vendor 集合、按 vendor 的模型拼写集合、模态分类集合。 */
interface PricingGroupSupportEntry {
  group: PricingGroupOption;
  declared: boolean;
  /** `supportedVendors` ∪ 单值 `vendorCode`（小写去重）；不含 `supportedModels` 的 key。 */
  vendors: ReadonlySet<string>;
  /** 按 vendor 的模型条目（小写 vendor → 展开后的拼写集合）；空集合 = 整 vendor。 */
  modelsByVendor: ReadonlyMap<string, ReadonlySet<string>>;
  /** 模态映射出的价格分类；空集合表示不按模态收窄。 */
  categories: ReadonlySet<string>;
}

function buildPricingGroupSupportEntry(group: PricingGroupOption): PricingGroupSupportEntry {
  const vendors = new Set<string>();
  const singleVendor = group.vendorCode.trim().toLowerCase();
  if (singleVendor.length > 0) vendors.add(singleVendor);
  for (const vendor of group.supportedVendors) {
    const normalized = vendor.trim().toLowerCase();
    if (normalized.length > 0) vendors.add(normalized);
  }
  const modelsByVendor = new Map<string, Set<string>>();
  for (const [rawVendor, models] of Object.entries(group.supportedModels)) {
    const vendor = rawVendor.trim().toLowerCase();
    if (vendor.length === 0) continue;
    const spellings = modelsByVendor.get(vendor) ?? new Set<string>();
    for (const model of models) {
      for (const spelling of modelSpellings(model, vendor)) {
        spellings.add(spelling);
      }
    }
    modelsByVendor.set(vendor, spellings);
  }
  const categories = new Set<string>();
  for (const modality of group.modalities) {
    for (const category of MODALITY_CATEGORIES[modality.trim().toLowerCase()] ?? []) {
      categories.add(category);
    }
  }
  return {
    group,
    declared: pricingGroupHasSupplyDeclaration(group),
    vendors,
    modelsByVendor,
    categories,
  };
}

/**
 * 分组是否声明供应 `vendorCode`（第一级：vendor 门禁）。
 *
 * 与后端 `AccountGroupSupportScope::declares_vendor` 对齐：
 * `supported_vendors` 或 `supported_models` 任一处列出该 vendor 即算声明。
 * 单 vendor 绑定字段 `vendorCode` 也计入（历史分组的快捷声明）。
 */
export function pricingGroupSupportsVendor(
  group: PricingGroupOption,
  vendorCode: string,
): boolean {
  const vendor = vendorCode.trim().toLowerCase();
  if (vendor.length === 0) return false;
  const entry = buildPricingGroupSupportEntry(group);
  return entry.vendors.has(vendor) || entry.modelsByVendor.has(vendor);
}

/**
 * 分组在该 vendor 下是否供应 `model`（第二级：模型门禁）。
 *
 * 与后端 `AccountGroupSupportScope::supports` 对齐：
 * - `supported_models` 里有该 vendor 的条目时，**该条目单独决定**——
 *   模型列表为空表示整个 vendor，否则按列表匹配；
 * - 只列了 vendor、没有模型条目 → 该 vendor 的全部模型；
 * - 其余为否。
 *
 * 模型匹配同时接受模型库的 catalog key（`vendor/model`）与裸模型 id，
 * 因为管理端支持模型两种写法都会写入。
 */
export function pricingGroupSupportsModel(
  group: PricingGroupOption,
  vendorCode: string,
  model: string,
): boolean {
  const vendor = vendorCode.trim().toLowerCase();
  if (vendor.length === 0) return false;
  const spellings = modelSpellings(model, vendor);
  if (spellings.length === 0) return false;
  const entry = buildPricingGroupSupportEntry(group);
  const listed = entry.modelsByVendor.get(vendor);
  if (listed !== undefined) {
    // 空列表 = 该 vendor 全部模型。
    if (listed.size === 0) return true;
    return spellings.some((spelling) => listed.has(spelling));
  }
  // 只声明了 vendor、没有模型条目 → 该 vendor 的全部模型（不限具体模型）。
  return entry.vendors.has(vendor);
}

/** 费率行对应的模型名：`catalogKey` 优先，缺失时退回 `resourceCode`。 */
function pricingRateModel(rate: OfficialPricingRate): string {
  return rate.catalogKey?.trim() || rate.resourceCode;
}

/** 预归一化条目是否服务某条费率（语义与 {@link pricingGroupMatchesRate} 一致）。 */
function pricingGroupEntryMatchesRate(
  entry: PricingGroupSupportEntry,
  rate: OfficialPricingRate,
): boolean {
  if (entry.declared) {
    const vendor = rate.vendorCode.trim().toLowerCase();
    if (vendor.length === 0) return false;
    const listed = entry.modelsByVendor.get(vendor);
    if (listed !== undefined) {
      if (listed.size > 0) {
        const spellings = modelSpellings(pricingRateModel(rate), vendor);
        if (!spellings.some((spelling) => listed.has(spelling))) return false;
      }
    } else if (!entry.vendors.has(vendor)) {
      return false;
    }
  }
  // 未声明模态（或声明了未知模态）时不额外收窄，避免空集合把分组筛空。
  if (entry.categories.size === 0) {
    return true;
  }
  return pricingRateCategories(rate).some((category) => entry.categories.has(category));
}

/**
 * 单个分组是否服务某条费率，按「vendor → 模型 → 分组」逐级收窄：
 *
 * 1. **vendor**：分组声明的供应 vendor 必须包含费率的 vendor；
 * 2. **模型**：分组在该 vendor 下声明的模型必须包含费率对应的模型
 *    （`catalogKey` 优先，缺失时退回 `resourceCode`）；
 * 3. **模态**：分组声明的模态映射出的价格分类必须命中费率分类。
 *
 * 任一级「未声明」都放行该级，避免把未配置分组筛空；但**供应商范围一旦声明，
 * 不在范围里的分组必须被排除**，这正是此前"每个模型列出全部分组"的根因。
 */
export function pricingGroupMatchesRate(
  group: PricingGroupOption,
  rate: OfficialPricingRate,
): boolean {
  return pricingGroupEntryMatchesRate(buildPricingGroupSupportEntry(group), rate);
}

/**
 * 分组的销售倍率（默认 1.0）。官方分组固定 1.0，账号分组按配置的倍率折算。
 */
export function pricingGroupMultiplier(group: PricingGroupOption): string {
  const multiplier = group.saleMultiplier?.trim() ?? '';
  return multiplier.length > 0 ? multiplier : '1';
}

/** 倍率的数值（仅用于排序/展示，价格计算仍走精确十进制乘法）。 */
export function pricingGroupMultiplierValue(group: PricingGroupOption): number {
  const value = Number.parseFloat(pricingGroupMultiplier(group));
  return Number.isFinite(value) ? value : 1;
}

/** 分组卡片列顺序：倍率从低到高，同倍率按名称、再按 code。 */
function comparePricingGroupsByMultiplier(
  left: PricingGroupOption,
  right: PricingGroupOption,
): number {
  return pricingGroupMultiplierValue(left) - pricingGroupMultiplierValue(right)
    || left.name.localeCompare(right.name)
    || left.code.localeCompare(right.code);
}

/**
 * 账号分组供应范围索引（高性能查询面）。
 *
 * 一次构建 `O(分组声明总量)`，此后按模型查询是哈希命中而非逐组重扫：
 * - `byModel`：带支持模型清单的分组，按 `vendor + 模型拼写` 键入（拼写已展开）；
 * - `byVendor`：整 vendor 声明的分组（`supported_models` 空条目，或只列
 *   vendor 未收窄模型），按 vendor 键入，命中即覆盖该 vendor 全部模型；
 * - `unconstrained`：未声明任何供应范围的分组（沿用后端语义：不限模型）。
 *
 * 分组若在某 vendor 下有非空模型条目，**只**进 `byModel`、绝不进该 vendor
 * 的 `byVendor`——否则整 vendor 声明会把支持模型收窄的模型重新放行，这与
 * 后端「模型条目优先」规则一致（见 `index_account_group_support`）。
 */
export interface PricingGroupSupportIndex {
  byModel: ReadonlyMap<string, readonly PricingGroupSupportEntry[]>;
  byVendor: ReadonlyMap<string, readonly PricingGroupSupportEntry[]>;
  unconstrained: readonly PricingGroupSupportEntry[];
}

function supportIndexKey(vendor: string, spelling: string): string {
  return `${vendor}\n${spelling}`;
}

/** 构建分组供应范围索引（见 {@link PricingGroupSupportIndex}）。 */
export function buildPricingGroupSupportIndex(
  groups: readonly PricingGroupOption[],
): PricingGroupSupportIndex {
  const byModel = new Map<string, PricingGroupSupportEntry[]>();
  const byVendor = new Map<string, PricingGroupSupportEntry[]>();
  const unconstrained: PricingGroupSupportEntry[] = [];
  const push = (map: Map<string, PricingGroupSupportEntry[]>, key: string, entry: PricingGroupSupportEntry) => {
    const bucket = map.get(key);
    if (bucket) {
      bucket.push(entry);
    } else {
      map.set(key, [entry]);
    }
  };
  for (const group of groups) {
    const entry = buildPricingGroupSupportEntry(group);
    if (!entry.declared) {
      unconstrained.push(entry);
      continue;
    }
    for (const [vendor, spellings] of entry.modelsByVendor) {
      if (spellings.size === 0) {
        push(byVendor, vendor, entry);
      } else {
        for (const spelling of spellings) {
          push(byModel, supportIndexKey(vendor, spelling), entry);
        }
      }
    }
    for (const vendor of entry.vendors) {
      if (!entry.modelsByVendor.has(vendor)) {
        push(byVendor, vendor, entry);
      }
    }
  }
  return { byModel, byVendor, unconstrained };
}

/**
 * 索引命中一个模型身份（vendor + 全部拼写 + 价格分类）的分组条目，
 * 已按模态分类过滤、按分组 code 去重（不排序，排序留给展示层）。
 */
function pricingGroupSupportCandidates(
  index: PricingGroupSupportIndex,
  vendorCode: string,
  models: readonly string[],
  categories: readonly string[],
): PricingGroupSupportEntry[] {
  const vendor = vendorCode.trim().toLowerCase();
  if (vendor.length === 0) return [];
  const seen = new Set<string>();
  const candidates: PricingGroupSupportEntry[] = [];
  const accept = (entry: PricingGroupSupportEntry) => {
    if (seen.has(entry.group.code)) return;
    seen.add(entry.group.code);
    if (entry.categories.size === 0 || categories.some((category) => entry.categories.has(category))) {
      candidates.push(entry);
    }
  };
  for (const model of models) {
    for (const spelling of modelSpellings(model, vendor)) {
      for (const entry of index.byModel.get(supportIndexKey(vendor, spelling)) ?? []) {
        accept(entry);
      }
    }
  }
  for (const entry of index.byVendor.get(vendor) ?? []) {
    accept(entry);
  }
  for (const entry of index.unconstrained) {
    accept(entry);
  }
  return candidates;
}

/**
 * 服务某个模型身份的账号分组列表（按倍率从低到高排序，同倍率按名称）。
 * 没有任何分组声明支持时返回空数组——展示层据此只渲染官方价格卡片。
 */
export function pricingGroupsServingModel(
  index: PricingGroupSupportIndex,
  vendorCode: string,
  models: readonly string[],
  categories: readonly string[],
): PricingGroupOption[] {
  return pricingGroupSupportCandidates(index, vendorCode, models, categories)
    .map((entry) => entry.group)
    .sort(comparePricingGroupsByMultiplier);
}

/** 一个模型行在分组索引中的身份：行 key（`vendor:resourceCode`）+ 全部费率行拼写与分类。 */
export interface PricingModelGroupIdentity {
  key: string;
  vendorCode: string;
  models: readonly string[];
  categories: readonly string[];
}

/**
 * 一次算齐当前页全部模型行的分组列：先建索引，再按模型行身份逐个哈希查询。
 * 返回 `modelKey → 排序后的分组列表`；没有分组支持的模型映射为空数组，
 * 调用方只渲染首个官方价格卡片（不虚构分组卡片）。
 */
export function buildPricingGroupsByModel(
  groups: readonly PricingGroupOption[],
  models: readonly PricingModelGroupIdentity[],
): Map<string, PricingGroupOption[]> {
  const index = buildPricingGroupSupportIndex(groups);
  const result = new Map<string, PricingGroupOption[]>();
  for (const model of models) {
    result.set(
      model.key,
      pricingGroupsServingModel(index, model.vendorCode, model.models, model.categories),
    );
  }
  return result;
}

/**
 * 一个模型身份在成员关系表中的全部查找键（小写）：原文、catalog key 全文、
 * 裸模型 id 与 `vendor/` 限定形式。目录端（model group catalog）与价格行端
 * 共用同一套展开规则，避免两侧拼写不一致导致按模型 ID 查不到分组。
 */
export function pricingModelMembershipKeys(model: string, vendorCode: string): string[] {
  return modelSpellings(model, vendorCode.trim().toLowerCase());
}

/**
 * 按模型 ID 查询到的账号分组成员关系（后端权威口径）算齐每行分组。
 *
 * `membership` 由 `GET /ai/routing/model_group_catalog` 归一化而来：键是
 * {@link pricingModelMembershipKeys} 展开的模型拼写，值是实际能服务该模型的
 * 分组 code（后端 `ModelGroupRoutingIndex::groups_for_model` 已同时校验模态、
 * 模型黑名单、声明的支持范围与可调用账号可达性）。这与仅按分组声明
 * （`supportedVendors`/`supportedModels`，未声明即不限）推导的回退口径不同：
 * 未声明的分组在回退口径下会出现在每个模型上，而成员关系只列真正能服务的
 * 分组。目录里没有该模型的，返回空数组——只渲染官方价格卡片，不虚构分组。
 * 分组对象本身（名称/倍率/标签）仍取自价格页的分组目录，目录外的 code 丢弃。
 */
export function buildPricingGroupsByModelFromMembership(
  groups: readonly PricingGroupOption[],
  models: readonly PricingModelGroupIdentity[],
  membership: ReadonlyMap<string, readonly string[]>,
): Map<string, PricingGroupOption[]> {
  const groupsByCode = new Map(groups.map((group) => [group.code.toLowerCase(), group]));
  const result = new Map<string, PricingGroupOption[]>();
  for (const model of models) {
    const vendor = model.vendorCode.trim().toLowerCase();
    const codes = new Set<string>();
    for (const rawModel of model.models) {
      for (const spelling of modelSpellings(rawModel, vendor)) {
        for (const code of membership.get(spelling) ?? []) {
          const normalized = code.trim().toLowerCase();
          if (normalized.length > 0) codes.add(normalized);
        }
      }
    }
    const serving = [...codes].flatMap((code) => {
      const group = groupsByCode.get(code);
      return group ? [group] : [];
    });
    result.set(model.key, serving.sort(comparePricingGroupsByMultiplier));
  }
  return result;
}

/**
 * 服务某组费率（同一模型的多条计量行）的账号分组列表（按倍率从低到高排序，
 * 同倍率按名称），用于「一行一个模型 + 每行首个官方分组卡片 + 后续分组价格
 * 卡片」的列顺序。内部走供应范围索引，不再逐组重扫费率行重复归一化。
 */
export function pricingGroupsServingRates(
  groups: readonly PricingGroupOption[],
  rates: readonly OfficialPricingRate[],
): PricingGroupOption[] {
  if (rates.length === 0) return [];
  const index = buildPricingGroupSupportIndex(groups);
  const served = new Map<string, PricingGroupOption>();
  for (const rate of rates) {
    for (const group of pricingGroupsServingModel(
      index,
      rate.vendorCode,
      [pricingRateModel(rate)],
      pricingRateCategories(rate),
    )) {
      served.set(group.code, group);
    }
  }
  return [...served.values()].sort(comparePricingGroupsByMultiplier);
}

/**
 * 生成价格行过滤器。没有分组/类型/标签筛选时恒为真；
 * 有筛选但没有任何命中的分组时恒为假（明确的空结果）。
 *
 * 命中判定走供应范围索引并按 `(vendor, 模型, 分类)` 缓存结果：同一模型的多
 * 条费率行只查一次，不随行数重复扫描分组与拼写。
 */
export function buildPricingGroupRateMatcher(
  groups: readonly PricingGroupOption[],
  selection: PricingGroupSelection,
): (rate: OfficialPricingRate) => boolean {
  if (!hasPricingGroupSelection(selection)) {
    return () => true;
  }
  const selectedGroups = resolveSelectedPricingGroups(groups, selection);
  if (selectedGroups.length === 0) {
    return () => false;
  }
  const index = buildPricingGroupSupportIndex(selectedGroups);
  const cache = new Map<string, boolean>();
  return (rate) => {
    const categories = pricingRateCategories(rate);
    const cacheKey = `${rate.vendorCode.trim().toLowerCase()}\n${pricingRateModel(rate).trim().toLowerCase()}\n${categories.join(',')}`;
    const cached = cache.get(cacheKey);
    if (cached !== undefined) return cached;
    const matched = pricingGroupSupportCandidates(
      index,
      rate.vendorCode,
      [pricingRateModel(rate)],
      categories,
    ).length > 0;
    cache.set(cacheKey, matched);
    return matched;
  };
}

/** 切换数组中的某个值（多选 chip / checkbox 共用）。 */
export function toggleSelectionValue<T extends string>(values: readonly T[], value: T): T[] {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}
