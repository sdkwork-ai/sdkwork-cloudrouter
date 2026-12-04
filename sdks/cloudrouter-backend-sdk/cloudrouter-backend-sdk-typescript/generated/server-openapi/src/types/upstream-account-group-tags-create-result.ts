import type { UpstreamAccountGroupTagResult } from './upstream-account-group-tag-result';

/** Upstream account group tags create result schema exposed by Cloud Router. */
export interface UpstreamAccountGroupTagsCreateResult {
  code: 0;
  data: unknown & UpstreamAccountGroupTagResult;
  /** Server-owned request correlation id. */
  traceId: string;
}
