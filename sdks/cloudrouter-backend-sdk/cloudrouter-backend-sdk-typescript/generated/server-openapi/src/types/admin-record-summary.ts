import type { AdminRecordCurrencyAmount } from './admin-record-currency-amount';

/** Complete request and consumption totals for one attributed seat. */
export interface AdminRecordSummary {
  /** Cache read tokens. */
  cacheReadTokens: string;
  /** Cost totals separated by currency. */
  costs: AdminRecordCurrencyAmount[];
  /** Enterprise authorization order filter. */
  enterpriseOrderId?: string;
  /** First request timestamp. */
  firstRequestAt?: string;
  /** Input tokens. */
  inputTokens: string;
  /** Last request timestamp. */
  lastRequestAt?: string;
  /** Output tokens. */
  outputTokens: string;
  /** Total debited points. */
  points: string;
  /** Request attempt count. */
  requestCount: string;
  /** Request attempts with resolved seat attribution. */
  resolvedSeatRequestCount: string;
  /** Seat id. */
  seatId: string;
  /** Input plus cache-read plus output tokens. */
  totalTokens: string;
  /** Request attempts without resolved seat attribution. */
  unresolvedSeatRequestCount: string;
}
