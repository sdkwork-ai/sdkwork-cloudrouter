/**
 * 账号分组列表的「拉全」快照。
 *
 * 账号页与账号分组页的类型/标签/倍率筛选都在客户端生效；只取第一页会让筛选项
 * 与总数、筛选结果不一致。列表接口 page_size 上限为 200，这里按页累加并在
 * 页数或总数收敛时停止，同时给出受上限限制的截断标记。
 */

/** 列表接口单页上限（OpenAPI page_size maximum） */
export const ACCOUNT_GROUP_PAGE_SIZE = 200;

/** 防止无界循环的最大页数：5 × 200 = 1000 个分组 */
export const MAX_ACCOUNT_GROUP_PAGES = 5;

export interface AccountGroupListPage<T> {
  items: T[];
  pageInfo?: { totalItems?: string | number } | null;
}

export interface AccountGroupSnapshot<T> {
  items: T[];
  /** 服务端总数；缺失时退化为已加载数量 */
  total: number;
  /** true 表示达到页数上限仍未取全，筛选只能覆盖已加载分组 */
  truncated: boolean;
}

/** 按页拉取全部分组；`fetchPage` 由调用方绑定搜索词等查询条件 */
export async function loadAccountGroupSnapshot<T>(
  fetchPage: (page: number, pageSize: number) => Promise<AccountGroupListPage<T>>,
  options: { pageSize?: number; maxPages?: number } = {},
): Promise<AccountGroupSnapshot<T>> {
  const pageSize = options.pageSize ?? ACCOUNT_GROUP_PAGE_SIZE;
  const maxPages = options.maxPages ?? MAX_ACCOUNT_GROUP_PAGES;
  const items: T[] = [];
  let total = 0;
  for (let page = 1; page <= maxPages; page += 1) {
    const result = await fetchPage(page, pageSize);
    items.push(...result.items);
    total = Number(result.pageInfo?.totalItems ?? items.length);
    if (result.items.length < pageSize || items.length >= total) break;
  }
  return { items, total, truncated: items.length < total };
}
