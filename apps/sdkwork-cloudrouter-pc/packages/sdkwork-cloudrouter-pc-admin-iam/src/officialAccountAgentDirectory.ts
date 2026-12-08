import { getSdkworkAgentBackendSdkClient } from '@sdkwork/cloudroutes-pc-commons/runtime';
import type { OfficialAccountsAgentDirectory } from '@sdkwork/iam-pc-admin-oauth';

/** Maximum page size accepted by the agent list endpoint. */
const MAX_PAGE_SIZE = 200;

/** Read-only shape of one backend agent record used by the directory. */
interface AdminAgentRecordShape {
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
 * Operator agent directory for the official-account association dialog.
 *
 * The backend SDK lists every managed agent of the tenant (draft, active, and
 * disabled), which is exactly the operator's authority. The directory only
 * maps the generated record onto the selector contract; it never performs raw
 * HTTP or assembles auth headers.
 * @returns the directory the shared panel consumes.
 */
export function createAdminOfficialAccountAgentDirectory(): OfficialAccountsAgentDirectory {
  return {
    scopeLabel: '全部智能体',
    async list(query) {
      const page = Math.max(1, query.page ?? 1);
      const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, query.pageSize ?? 20));
      const result = await getSdkworkAgentBackendSdkClient().ai.agents.list({
        page,
        pageSize,
        ...(query.q === undefined || query.q.trim() === '' ? {} : { q: query.q.trim() }),
      });
      const items = (result.items as AdminAgentRecordShape[])
        .filter((record) => record.deletedAt === undefined || record.deletedAt === null)
        .map((record) => ({
          id: record.agentId.trim() === '' ? record.id : record.agentId,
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
      const pageInfo = result.pageInfo;
      return {
        items,
        totalItems: Number(pageInfo.totalItems ?? items.length),
        page: pageInfo.page ?? page,
        pageSize: pageInfo.pageSize ?? pageSize,
      };
    },
  };
}
