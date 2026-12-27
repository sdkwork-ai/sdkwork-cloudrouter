import type { OpenAiRechargeCouponBenefit } from './open-ai-recharge-coupon-benefit';

/** OpenAI-compatible open ai recharge coupon redemption schema exposed by Cloud Router. */
export interface OpenAiRechargeCouponRedemption {
  /** Benefit field on the open ai recharge coupon redemption, using the open ai recharge coupon benefit module. */
  benefit: OpenAiRechargeCouponBenefit;
  /** Relay coupon-redemption order identifier. */
  orderId: string;
  /** Relay coupon-redemption order number. */
  orderNo: string;
  /** Whether the idempotency key replayed an existing order. */
  replayed: boolean;
  /** Fulfillment status of the coupon redemption. */
  status: string;
}
