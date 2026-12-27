/** OpenAI-compatible open ai recharge coupon redeem request schema exposed by Cloud Router. */
export interface OpenAiRechargeCouponRedeemRequest {
  /** Current city code for city-restricted wallet coupons. */
  cityCode?: string | null;
  /** Coupon redemption code. */
  couponCode: string;
  /** Caller-side idempotency key scoped to the API key owner. */
  idempotencyKey?: string | null;
}
