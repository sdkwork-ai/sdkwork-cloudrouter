import { getSdkworkAgentAppSdkClient } from '@sdkwork/cloudroutes-pc-commons/runtime';
import type { OfficialAccountsAgentDirectory } from '@sdkwork/iam-pc-official-accounts';

/** Number of agents fetched per scope before local paging. */
const SCOPE_FETCH_SIZE = 200;
/** Maximum page size returned to the selector. */
const MAX_PAGE_SIZE = 200;

interface AppAgentRecordShape {
  id: string
  agentId: string
  code: string
  displayName: string
  description?: string | null
  status: string
  visibility: string
  tags: string[]
  deletedAt?: string | null
}

/**
 * Self-service agent directory for the console's official-account pages.
 *
 * A console user may associate an agent they own (`scope` omitted, which the
 * app API documents as "owned by the authenticated user") or one visible in
 * their organization workspace (`scope: workspace`). Both lists are merged and
 * de-duplicated, then paged locally, because the generated app API exposes one
 * scope per request. A failure of one scope keeps the other usable; a failure
 * of both rejects so the selector shows its retry affordance.
 * @returns the directory the shared panel consumes.
 */
export function createConsoleOfficialAccountAgentDirectory(): OfficialAccountsAgentDirectory {
  const client = getSdkworkAgentAppSdkClient();
  // The app API exposes one scope per request, so an exact merged page and
  // total require walking both scopes to exhaustion (bounded by each
  // scope's server-reported total). The previous implementation fetched
  // only the first 200 rows per scope and then sliced locally, which
  // silently truncated the directory and reported a wrong totalItems
  // beyond that. (A server-side union scope would remove this walk; until
  // then correctness wins over the extra page requests for this directory.)
  async function fetchScope(
    scopeParams: { scope?: 'workspace' },
    keyword: string,
  ): Promise<AppAgentRecordShape[]> {
    const records: AppAgentRecordShape[] = [];
    for (let page = 1; ; page += 1) {
      const result = await client.ai.agents.list({
        ...scopeParams,
        page,
        pageSize: SCOPE_FETCH_SIZE,
        ...(keyword === '' ? {} : { q: keyword }),
      });
      const items = result.items as AppAgentRecordShape[];
      records.push(...items);
      const total = result.pageInfo?.totalItems;
      const exhausted = typeof total === 'number'
        ? page * SCOPE_FETCH_SIZE >= total
        : items.length < SCOPE_FETCH_SIZE;
      if (exhausted) {
        return records;
      }
    }
  }
  return {
    scopeLabel: '我的与组织内智能体',
    async list(query) {
      const keyword = query.q?.trim() ?? '';
      const [workspace, mine] = await Promise.allSettled([
        fetchScope({ scope: 'workspace' }, keyword),
        fetchScope({}, keyword),
      ]);
      if (workspace.status === 'rejected' && mine.status === 'rejected') {
        throw workspace.reason instanceof Error ? workspace.reason : new Error(String(workspace.reason));
      }
      const merged = new Map<string, AppAgentRecordShape>();
      for (const result of [workspace, mine]) {
        if (result.status !== 'fulfilled') continue;
        for (const record of result.value) {
          if (record.deletedAt !== undefined && record.deletedAt !== null) continue;
          const id = record.agentId.trim() === '' ? record.id : record.agentId;
          if (!merged.has(id)) merged.set(id, record);
        }
      }
      const all = [...merged.entries()].map(([id, record]) => ({
        id,
        agentId: record.agentId,
        code: record.code,
        displayName: record.displayName,
        ...(record.description === undefined || record.description === null
          ? {}
          : { description: record.description }),
        status: record.status,
        visibility: record.visibility,
        tags: record.tags,
      }));
      const page = Math.max(1, query.page ?? 1);
      const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, query.pageSize ?? 20));
      const start = (page - 1) * pageSize;
      return {
        items: all.slice(start, start + pageSize),
        totalItems: all.length,
        page,
        pageSize,
      };
    },
  };
}
