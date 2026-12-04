import type { UpstreamAccountGroupTagResult } from './upstream-account-group-tag-result';

/** Upstream account group tags update result schema exposed by Cloud Router. */
export interface UpstreamAccountGroupTagsUpdateResult {
  code: 0;
  data: unknown & UpstreamAccountGroupTagResult;
  /** Server-owned request correlation id. */
  traceId: string;
}
