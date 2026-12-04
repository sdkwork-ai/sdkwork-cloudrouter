/**
 * 账号分组侧栏「账号个数」的取值。
 *
 * 分组列表接口直接返回服务端聚合的 `memberCount`，因此一个列表请求就能让侧栏显示
 * 全部分组的账号个数，不再需要「每个分组一次成员请求」的 N+1 查询。
 *
 * 该字段是 int64 线格式字符串（API_SPEC §13.6）：这里只做展示用的安全解析，
 * 不把 id/计数转成浮点数长期持有，无法解析时退化为 0 而不是显示 `NaN`。
 */

/** 分组 id → 成员账号 id 列表（仅在需要成员明细时按需加载） */
export type AccountGroupMembershipCache = Record<string, string[]>;

/** 与分组列表 `memberCount` 字段对齐的最小形状 */
export interface AccountGroupCountSource {
  id: string;
  memberCount?: string | number | null;
}

/**
 * 解析服务端 `memberCount`。
 *
 * 负数或非数字一律按 0 处理：数据库 COUNT 不会为负，出现负值只可能是契约漂移，
 * 此时显示 0 比显示一个错误的负数更能避免误导。
 */
export function parseMemberCount(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const parsed = typeof value === 'number' ? value : Number(value.trim());
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.trunc(parsed);
}

/** 把分组列表转换为侧栏计数表，保持分组顺序 */
export function groupMemberCounts(groups: readonly AccountGroupCountSource[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const group of groups) {
    counts[group.id] = parseMemberCount(group.memberCount);
  }
  return counts;
}
