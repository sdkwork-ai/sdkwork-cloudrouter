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
 * 价格页价格来自官方费率（按资源聚合），并不直接携带账号分组维度；每行
 * 展示哪些分组只能由服务端按模型 ID 查询的成员关系决定（见
 * {@link buildPricingGroupsByModelFromMembership}），查不到即无分组卡片，
 * 不按分组声明兜底推导。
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

/** 一个模型行在成员关系查询中的身份：行 key（`vendor:resourceCode`）+ 全部费率行模型拼写。 */
export interface PricingModelGroupIdentity {
  key: string;
  vendorCode: string;
  models: readonly string[];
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
 * 模型黑名单、声明的支持范围与可调用账号可达性）。这是价格页唯一的分组
 * 来源：不按分组声明兜底推导，目录里没有该模型（或成员关系未查到）的，
 * 返回空数组——只渲染官方价格卡片，不虚构分组。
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

/** 切换数组中的某个值（多选 chip / checkbox 共用）。 */
export function toggleSelectionValue<T extends string>(values: readonly T[], value: T): T[] {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}
