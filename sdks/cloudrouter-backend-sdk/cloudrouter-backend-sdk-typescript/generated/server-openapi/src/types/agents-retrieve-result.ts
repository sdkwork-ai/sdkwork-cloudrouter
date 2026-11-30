/** Agents retrieve result schema exposed by Cloud Router. */
export interface AgentsRetrieveResult {
  code: 0;
  data: unknown & NoData;
  /** Server-owned request correlation id. */
  traceId: string;
}
