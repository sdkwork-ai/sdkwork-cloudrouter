/** Upstream recharge subscription order schema exposed by Cloud Router. */
export interface UpstreamRechargeSubscriptionOrder {
  /** Action field on upstream recharge subscription order. */
  action: string;
  /** Amount field on upstream recharge subscription order. */
  amount: string;
  /** Cashier url field on upstream recharge subscription order. */
  cashierUrl: string;
  /** Created at field on upstream recharge subscription order. */
  createdAt: string;
  /** Currency code field on upstream recharge subscription order. */
  currencyCode: string;
  /** Duration days field on upstream recharge subscription order. */
  durationDays: string;
  /** Expires at field on upstream recharge subscription order. */
  expiresAt: string;
  /** Next action field on upstream recharge subscription order. */
  nextAction: string;
  /** Order id field on upstream recharge subscription order. */
  orderId: string;
  /** Order no field on upstream recharge subscription order. */
  orderNo: string;
  /** Out trade no field on upstream recharge subscription order. */
  outTradeNo: string;
  /** Package id field on upstream recharge subscription order. */
  packageId: string;
  /** Package name field on upstream recharge subscription order. */
  packageName: string;
  /** Paid at field on upstream recharge subscription order. */
  paidAt: string | null;
  /** Qr code payload field on upstream recharge subscription order. */
  qrCodePayload: string;
  /** Quantity field on upstream recharge subscription order. */
  quantity: string;
  /** Status field on upstream recharge subscription order. */
  status: string;
}
