/** Servers update result schema exposed by Cloud Router. */
export interface ServersUpdateResult {
  code: 0;
  data: unknown & NoData;
  /** Server-owned request correlation id. */
  traceId: string;
}
