/** OpenAI-compatible open ai recharge subscription order schema exposed by Cloud Router. */
export interface OpenAiRechargeSubscriptionOrder {
  /** Membership action submitted for the order. */
  action: string;
  /** Payable amount in major units as a decimal string. */
  amount: string;
  /** Cashier deep link when the relay produced one. */
  cashierUrl: string;
  /** Order creation time (RFC 3339). */
  createdAt: string;
  /** ISO-4217 currency code of `amount`. */
  currencyCode: string;
  /** Billing duration in days. */
  durationDays: string;
  /** Payment expiry (RFC 3339). */
  expiresAt: string;
  /** Next action to render (`scan_qr`, `cashier`, `redirect`, `none`). */
  nextAction: string;
  /** Relay subscription order identifier. */
  orderId: string;
  /** Relay subscription order number. */
  orderNo: string;
  /** Out-trade number used for payment reconciliation. */
  outTradeNo: string;
  /** Purchased package identifier. */
  packageId: string;
  /** Purchased package display name. */
  packageName: string;
  /** Payment time (RFC 3339); null while unpaid. */
  paidAt: string | null;
  /** QR payload when the relay produced one. */
  qrCodePayload: string;
  /** Seat quantity. */
  quantity: string;
  /** Order status (`pending`, `paid`, `failed`, `cancelled`). */
  status: string;
}
