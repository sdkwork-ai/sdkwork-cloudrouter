/** Agents update result schema exposed by Cloud Router. */
export interface AgentsUpdateResult {
  code: 0;
  data: unknown & NoData;
  /** Server-owned request correlation id. */
  traceId: string;
}
