/** Agents restore result schema exposed by Cloud Router. */
export interface AgentsRestoreResult {
  code: 0;
  data: unknown & NoData;
  /** Server-owned request correlation id. */
  traceId: string;
}
