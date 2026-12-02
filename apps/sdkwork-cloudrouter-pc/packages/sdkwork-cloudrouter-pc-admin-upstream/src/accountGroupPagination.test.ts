import { describe, expect, it } from 'vitest';
import { loadAccountGroupSnapshot } from './accountGroupPagination';

/**
 * 分组列表「拉全」契约：筛选项与筛选结果依赖完整快照，
 * 任何一页的遗漏都会让类型/标签/倍率筛选与总数不一致。
 */
describe('account group snapshot pagination', () => {
  it('stops after a short page and keeps the server total', async () => {
    const pages = new Map([
      [1, { items: ['a', 'b'], pageInfo: { totalItems: '2' } }],
    ]);
    const snapshot = await loadAccountGroupSnapshot(async (page) => pages.get(page) ?? { items: [] }, { pageSize: 2 });

    expect(snapshot).toEqual({ items: ['a', 'b'], total: 2, truncated: false });
  });

  it('collects every page until the total is reached', async () => {
    const pages = new Map([
      [1, { items: ['a', 'b'], pageInfo: { totalItems: '5' } }],
      [2, { items: ['c', 'd'], pageInfo: { totalItems: '5' } }],
      [3, { items: ['e'], pageInfo: { totalItems: '5' } }],
    ]);
    const requested: number[] = [];
    const snapshot = await loadAccountGroupSnapshot(
      async (page) => {
        requested.push(page);
        return pages.get(page) ?? { items: [] };
      },
      { pageSize: 2 },
    );

    expect(requested).toEqual([1, 2, 3]);
    expect(snapshot.items).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(snapshot.truncated).toBe(false);
  });

  it('marks a snapshot truncated when the page cap is reached first', async () => {
    const pages = new Map([
      [1, { items: ['a', 'b'], pageInfo: { totalItems: '99' } }],
      [2, { items: ['c', 'd'], pageInfo: { totalItems: '99' } }],
    ]);
    const snapshot = await loadAccountGroupSnapshot(
      async (page) => pages.get(page) ?? { items: [] },
      { pageSize: 2, maxPages: 2 },
    );

    expect(snapshot.items).toEqual(['a', 'b', 'c', 'd']);
    expect(snapshot.total).toBe(99);
    expect(snapshot.truncated).toBe(true);
  });
});
