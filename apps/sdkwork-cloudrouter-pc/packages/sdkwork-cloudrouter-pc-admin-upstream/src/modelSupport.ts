import type { UpstreamAccountGroupModelListEntry } from '@sdkwork/cloudrouter-pc-admin-core/sdk';

/**
 * 分组支持模型 item 的纯数据操作。
 *
 * 目录与运营输入的模型名在大小写和空白上并不一致（`DeepSeek-Chat` /
 * `deepseek-chat`），但它们在网关里是同一个模型。所有去重、查找、过滤都
 * 走 `modelKey`，避免同一模型以两种写法出现在支持模型清单里。
 */
export function modelKey(model: string): string {
  return model.trim().toLowerCase();
}

/** 追加模型名：忽略空值，按大小写不敏感去重，保留已有顺序。 */
export function addModelNames(models: readonly string[], names: readonly string[]): string[] {
  const next = [...models];
  const seen = new Set(models.map(modelKey));
  for (const name of names) {
    const model = name.trim();
    if (model === '') continue;
    const key = modelKey(model);
    if (seen.has(key)) continue;
    seen.add(key);
    next.push(model);
  }
  return next;
}

/** 把新添加的模型放到列表最上方，保留输入顺序并跳过已有或空白项。 */
export function prependModelNames(models: readonly string[], names: readonly string[]): string[] {
  const seen = new Set(models.map(modelKey));
  const added: string[] = [];
  for (const name of names) {
    const model = name.trim();
    if (model === '') continue;
    const key = modelKey(model);
    if (seen.has(key)) continue;
    seen.add(key);
    added.push(model);
  }
  return added.length === 0 ? [...models] : [...added, ...models];
}

/** 删除一个模型 item（大小写不敏感，连带同一模型的其他写法）。 */
export function removeModelName(models: readonly string[], model: string): string[] {
  const key = modelKey(model);
  return models.filter((item) => modelKey(item) !== key);
}

export type RenameModelResult =
  | { ok: true; models: string[] }
  | { ok: false; reason: 'empty' | 'duplicate' };

/**
 * 原地修改一个模型名，保留它在列表中的位置。
 *
 * 改名后不允许与同 vendor 的其他模型大小写不敏感地重名，也不允许空名；
 * 是否仍属于目录模型由调用方的候选目录重新判定（不在目录中的改名按手动模型展示）。
 */
export function renameModel(
  models: readonly string[],
  current: string,
  next: string,
): RenameModelResult {
  const currentKey = modelKey(current);
  const nextName = next.trim();
  if (nextName === '') return { ok: false, reason: 'empty' };
  const nextKey = modelKey(nextName);
  if (models.some((model) => modelKey(model) !== currentKey && modelKey(model) === nextKey)) {
    return { ok: false, reason: 'duplicate' };
  }
  return {
    ok: true,
    models: models.map((model) => (modelKey(model) === currentKey ? nextName : model)),
  };
}

/** 目录里尚未加入支持模型的模型，保持目录顺序。 */
export function missingCandidateModels(
  selected: readonly string[],
  candidates: readonly string[],
): string[] {
  const selectedKeys = new Set(selected.map(modelKey));
  return candidates.filter((candidate) => !selectedKeys.has(modelKey(candidate)));
}

/** 已选模型里不在候选目录中的条目（历史配置、切换分组类型后的旧值）。 */
export function modelsOutsideCatalog(
  selected: readonly string[],
  candidates: readonly string[],
): string[] {
  const candidateKeys = new Set(candidates.map(modelKey));
  return selected.filter((model) => !candidateKeys.has(modelKey(model)));
}

/**
 * 添加模型下拉的候选项：排除已选、按名称过滤、限制渲染数量。
 * `total` 是过滤后的完整数量，用于提示「还有 N 个」。
 */
export function filterCandidateModels(
  candidates: readonly string[],
  selected: readonly string[],
  query: string,
  limit = 50,
): { matches: string[]; total: number } {
  const selectedKeys = new Set(selected.map(modelKey));
  const keyword = query.trim().toLowerCase();
  const matched = candidates.filter((candidate) => {
    const key = modelKey(candidate);
    if (selectedKeys.has(key)) return false;
    return keyword === '' || key.includes(keyword);
  });
  return { matches: matched.slice(0, Math.max(0, limit)), total: matched.length };
}

/**
 * 归一化支持模型条目：去空 vendor、合并重复 vendor、模型去重。
 * 旧数据或复制操作可能留下重复条目，渲染前收敛成一条，避免同一 vendor 两张卡片。
 */
export function normalizeSupportedModelEntries(
  entries: readonly UpstreamAccountGroupModelListEntry[],
): UpstreamAccountGroupModelListEntry[] {
  const byVendor = new Map<string, UpstreamAccountGroupModelListEntry>();
  for (const entry of entries) {
    const vendorCode = entry.vendorCode.trim();
    if (vendorCode === '') continue;
    const key = vendorCode.toLowerCase();
    const existing = byVendor.get(key);
    if (existing === undefined) {
      byVendor.set(key, { vendorCode, models: addModelNames([], entry.models) });
      continue;
    }
    // 保留先出现的 vendorCode 大小写，把后出现条目的模型并进来。
    existing.models = addModelNames(existing.models, entry.models);
  }
  return [...byVendor.values()];
}

/** 支持模型里已显式列出的模型总数（不含「全部模型」条目的目录数量）。 */
export function supportedModelCount(
  entries: readonly UpstreamAccountGroupModelListEntry[],
): number {
  return normalizeSupportedModelEntries(entries).reduce((sum, entry) => sum + entry.models.length, 0);
}
