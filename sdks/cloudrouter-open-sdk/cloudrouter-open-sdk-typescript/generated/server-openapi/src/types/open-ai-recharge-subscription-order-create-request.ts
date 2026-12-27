/** OpenAI-compatible open ai recharge subscription order create request schema exposed by Cloud Router. */
export interface OpenAiRechargeSubscriptionOrderCreateRequest {
  /** Membership action (`purchase`, `renew`, `upgrade`, or `add_seats`); defaults to `purchase`. */
  action?: string | null;
  /** Caller-side idempotency key scoped to the API key owner. */
  idempotencyKey?: string | null;
  /** Relay subscription package identifier. */
  packageId: string;
  /** Relay payment method key; omit to let the relay choose its default. */
  paymentMethod?: string | null;
  /** Relay payment product; defaults to `mobile_cashier_h5`. */
  paymentProduct?: string | null;
  /** Seat quantity as a decimal string; defaults to 1. */
  quantity?: string | null;
}
