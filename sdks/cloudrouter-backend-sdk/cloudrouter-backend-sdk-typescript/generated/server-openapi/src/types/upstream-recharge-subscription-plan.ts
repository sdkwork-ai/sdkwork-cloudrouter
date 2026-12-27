/** Upstream recharge subscription plan schema exposed by Cloud Router. */
export interface UpstreamRechargeSubscriptionPlan {
  /** Currency code field on upstream recharge subscription plan. */
  currencyCode: string;
  /** Description field on upstream recharge subscription plan. */
  description: string | null;
  /** Duration days field on upstream recharge subscription plan. */
  durationDays: string;
  /** Gift quota points field on upstream recharge subscription plan. */
  giftQuotaPoints: string;
  /** Name field on upstream recharge subscription plan. */
  name: string;
  /** Original price amount field on upstream recharge subscription plan. */
  originalPriceAmount: string | null;
  /** Package group id field on upstream recharge subscription plan. */
  packageGroupId: string;
  /** Package id field on upstream recharge subscription plan. */
  packageId: string;
  /** Plan id field on upstream recharge subscription plan. */
  planId: string;
  /** Plan name field on upstream recharge subscription plan. */
  planName: string | null;
  /** Plan rank field on upstream recharge subscription plan. */
  planRank: string;
  /** Points field on upstream recharge subscription plan. */
  points: string;
  /** Price amount field on upstream recharge subscription plan. */
  priceAmount: string;
  /** Recommended field on upstream recharge subscription plan. */
  recommended: boolean;
  /** Recurrence cycle field on upstream recharge subscription plan. */
  recurrenceCycle: string | null;
  /** Tags field on upstream recharge subscription plan. */
  tags: string[];
}
