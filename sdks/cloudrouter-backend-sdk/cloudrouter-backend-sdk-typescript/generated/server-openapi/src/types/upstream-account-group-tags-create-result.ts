/** Upstream account group tags create result schema exposed by Cloud Router. */
export interface UpstreamAccountGroupTagsCreateResult {
  code: 0;
  data: unknown & UpstreamAccountGroupTagsCreateResult;
  /** Server-owned request correlation id. */
  traceId: string;
}
