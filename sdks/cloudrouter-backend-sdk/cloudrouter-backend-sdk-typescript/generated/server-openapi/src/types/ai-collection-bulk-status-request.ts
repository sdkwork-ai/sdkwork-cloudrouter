/** Ai collection bulk status request schema exposed by Cloud Router. */
export interface AiCollectionBulkStatusRequest {
  /** Optional collection-kind narrowing; omitted flips every kind. */
  collectionKind?: 'mixed' | 'skill' | 'mcp' | 'agent' | 'plugin';
  /** Target record status: `enabled` enables every disabled row, `disabled` disables every enabled one. */
  status: 'enabled' | 'disabled';
}
