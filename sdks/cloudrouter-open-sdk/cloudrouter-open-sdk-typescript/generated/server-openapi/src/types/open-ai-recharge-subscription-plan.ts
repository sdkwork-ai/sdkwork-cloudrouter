/** OpenAI-compatible open ai recharge subscription plan schema exposed by Cloud Router. */
export interface OpenAiRechargeSubscriptionPlan {
  /** ISO-4217 currency code of the price. */
  currencyCode: string;
  /** Package description. */
  description: string | null;
  /** Billing duration in days. */
  durationDays: string;
  /** Gifted platform AI quota points. */
  giftQuotaPoints: string;
  /** Package display name. */
  name: string;
  /** Original price in major units as a decimal string. */
  originalPriceAmount: string | null;
  /** Catalog package group identifier. */
  packageGroupId: string;
  /** Relay subscription package identifier. */
  packageId: string;
  /** Catalog plan identifier. */
  planId: string;
  /** Plan tier display name. */
  planName: string | null;
  /** Plan rank as a decimal string. */
  planRank: string;
  /** Membership points included with the package. */
  points: string;
  /** Price in major units as a decimal string. */
  priceAmount: string;
  /** Whether the package is recommended. */
  recommended: boolean;
  /** Billing recurrence cycle. */
  recurrenceCycle: string | null;
  /** Free-form catalog tags. */
  tags: string[];
}
