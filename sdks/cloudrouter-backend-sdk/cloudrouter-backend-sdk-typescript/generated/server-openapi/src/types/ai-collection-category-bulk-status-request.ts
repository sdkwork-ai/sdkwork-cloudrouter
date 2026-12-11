/** Ai collection category bulk status request schema exposed by Cloud Router. */
export interface AiCollectionCategoryBulkStatusRequest {
  /** Optional collection-kind narrowing; omitted flips every kind. */
  collectionKind?: 'mixed' | 'skill' | 'mcp' | 'agent' | 'plugin';
  /** Target record status: `enabled` enables every disabled row, `disabled` disables every enabled one. */
  status: 'enabled' | 'disabled';
}
