/** Servers tools create result schema exposed by Cloud Router. */
export interface ServersToolsCreateResult {
  code: 0;
  data: unknown & NoData;
  /** Server-owned request correlation id. */
  traceId: string;
}
