/** Currency-scoped admin record cost total. */
export interface AdminRecordCurrencyAmount {
  /** Total customer charge in the currency minor-unit decimal representation. */
  amount: string;
  /** ISO currency code. */
  currency: string;
}
