import type { UpstreamRechargeCouponBenefit } from './upstream-recharge-coupon-benefit';

/** Upstream recharge coupon redemption schema exposed by Cloud Router. */
export interface UpstreamRechargeCouponRedemption {
  /** Benefit field on upstream recharge coupon redemption. */
  benefit: UpstreamRechargeCouponBenefit;
  /** Order id field on upstream recharge coupon redemption. */
  orderId: string;
  /** Order no field on upstream recharge coupon redemption. */
  orderNo: string;
  /** Replayed field on upstream recharge coupon redemption. */
  replayed: boolean;
  /** Status field on upstream recharge coupon redemption. */
  status: string;
}
