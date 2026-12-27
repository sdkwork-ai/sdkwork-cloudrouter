/** Create upstream supplier recharge subscription order request schema exposed by Cloud Router. */
export interface CreateUpstreamSupplierRechargeSubscriptionOrderRequest {
  /** Action field on create upstream supplier recharge subscription order request. */
  action?: string | null;
  /** Package id field on create upstream supplier recharge subscription order request. */
  packageId: string;
  /** Payment method field on create upstream supplier recharge subscription order request. */
  paymentMethod?: string | null;
  /** Payment product field on create upstream supplier recharge subscription order request. */
  paymentProduct?: string | null;
  /** Quantity field on create upstream supplier recharge subscription order request. */
  quantity?: string | null;
}
