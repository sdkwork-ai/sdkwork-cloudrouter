/** Ai collection bulk status result data exposed by Cloud Router. */
export interface AiCollectionBulkStatusData {
  sourceStatus: 'enabled' | 'disabled';
  targetStatus: 'enabled' | 'disabled';
  /** Rows moved by the flip, as an exact decimal string (API_SPEC §13.6). */
  updatedCount: string;
}
