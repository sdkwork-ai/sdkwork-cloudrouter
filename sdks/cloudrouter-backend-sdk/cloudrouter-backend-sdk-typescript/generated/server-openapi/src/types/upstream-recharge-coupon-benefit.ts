/** Upstream recharge coupon benefit schema exposed by Cloud Router. */
export interface UpstreamRechargeCouponBenefit {
  /** Currency code field on upstream recharge coupon benefit. */
  currencyCode?: string | null;
  /** Daily quota field on upstream recharge coupon benefit. */
  dailyQuota?: string | null;
  /** Duration days field on upstream recharge coupon benefit. */
  durationDays?: string | null;
  /** Expires at field on upstream recharge coupon benefit. */
  expiresAt?: string | null;
  /** Grant amount field on upstream recharge coupon benefit. */
  grantAmount?: string | null;
  /** Grant points field on upstream recharge coupon benefit. */
  grantPoints?: string | null;
  /** Kind field on upstream recharge coupon benefit. */
  kind: 'token_bank_credit' | 'points_credit' | 'cash_credit' | 'subscription';
  /** Package id field on upstream recharge coupon benefit. */
  packageId?: string | null;
  /** Period field on upstream recharge coupon benefit. */
  period?: string | null;
  /** Product id field on upstream recharge coupon benefit. */
  productId?: string | null;
  /** Sku id field on upstream recharge coupon benefit. */
  skuId?: string | null;
  /** Starts at field on upstream recharge coupon benefit. */
  startsAt?: string | null;
  /** Subscription id field on upstream recharge coupon benefit. */
  subscriptionId?: string | null;
  /** Target asset field on upstream recharge coupon benefit. */
  targetAsset?: string | null;
  /** Total quota field on upstream recharge coupon benefit. */
  totalQuota?: string | null;
}
