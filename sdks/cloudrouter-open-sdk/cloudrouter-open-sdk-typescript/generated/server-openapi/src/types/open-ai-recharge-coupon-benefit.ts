/** OpenAI-compatible open ai recharge coupon benefit schema exposed by Cloud Router. */
export interface OpenAiRechargeCouponBenefit {
  /** Currency code of a cash grant. */
  currencyCode?: string | null;
  /** Subscription daily quota. */
  dailyQuota?: string | null;
  /** Subscription duration in days. */
  durationDays?: string | null;
  /** Subscription expiry time (RFC 3339). */
  expiresAt?: string | null;
  /** Token Bank or cash grant amount. */
  grantAmount?: string | null;
  /** Membership points granted. */
  grantPoints?: string | null;
  /** Benefit kind delivered by the coupon. */
  kind: 'token_bank_credit' | 'points_credit' | 'cash_credit' | 'subscription';
  /** Membership package id. */
  packageId?: string | null;
  /** Subscription billing period. */
  period?: string | null;
  /** Subscription product id. */
  productId?: string | null;
  /** Subscription SKU id. */
  skuId?: string | null;
  /** Subscription start time (RFC 3339). */
  startsAt?: string | null;
  /** Created membership subscription id. */
  subscriptionId?: string | null;
  /** Target asset for an account-value benefit. */
  targetAsset?: string | null;
  /** Subscription total quota. */
  totalQuota?: string | null;
}
