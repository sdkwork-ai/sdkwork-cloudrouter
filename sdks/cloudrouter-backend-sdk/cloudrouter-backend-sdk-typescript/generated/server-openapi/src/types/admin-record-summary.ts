/** Complete request and consumption totals for one attributed seat. */
export interface AdminRecordSummary {
  /** Cache read tokens field on admin record summary. */
  cacheReadTokens: string;
  /** Costs field on admin record summary. */
  costs: { amount: string; currency: string; }[];
  /** Enterprise order id field on admin record summary. */
  enterpriseOrderId?: string;
  /** First request at field on admin record summary. */
  firstRequestAt?: string;
  /** Input tokens field on admin record summary. */
  inputTokens: string;
  /** Last request at field on admin record summary. */
  lastRequestAt?: string;
  /** Output tokens field on admin record summary. */
  outputTokens: string;
  /** Points field on admin record summary. */
  points: string;
  /** Request count field on admin record summary. */
  requestCount: string;
  /** Resolved seat request count field on admin record summary. */
  resolvedSeatRequestCount: string;
  /** Seat id field on admin record summary. */
  seatId: string;
  /** Total tokens field on admin record summary. */
  totalTokens: string;
  /** Unresolved seat request count field on admin record summary. */
  unresolvedSeatRequestCount: string;
}
