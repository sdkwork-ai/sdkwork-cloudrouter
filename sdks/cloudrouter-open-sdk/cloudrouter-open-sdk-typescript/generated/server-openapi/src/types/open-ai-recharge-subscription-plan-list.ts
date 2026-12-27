import type { OpenAiRechargeSubscriptionPlan } from './open-ai-recharge-subscription-plan';

/** OpenAI-compatible open ai recharge subscription plan list schema exposed by Cloud Router. */
export interface OpenAiRechargeSubscriptionPlanList {
  /** Purchasable subscription packages in relay display order. */
  items: OpenAiRechargeSubscriptionPlan[];
}
