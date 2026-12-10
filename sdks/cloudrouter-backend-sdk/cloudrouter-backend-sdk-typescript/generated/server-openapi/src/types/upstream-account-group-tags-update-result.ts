/** Upstream account group tags update result schema exposed by Cloud Router. */
export interface UpstreamAccountGroupTagsUpdateResult {
  code: 0;
  data: unknown & UpstreamAccountGroupTagsUpdateResult;
  /** Server-owned request correlation id. */
  traceId: string;
}
