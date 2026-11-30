/** Memories list result schema exposed by Cloud Router. */
export interface MemoriesListResult {
  code: 0;
  data: unknown & NoData;
  /** Server-owned request correlation id. */
  traceId: string;
}
