import type { AppApiKeyItem } from './app-api-key-item';

/** App api key reveal response schema exposed by Cloud Router. */
export interface AppApiKeyRevealResponse {
  /** Item field on app api key reveal response. */
  item: AppApiKeyItem;
  /** Plaintext of the revealed key, returned only by this audited operation. */
  rawKey: string;
}
