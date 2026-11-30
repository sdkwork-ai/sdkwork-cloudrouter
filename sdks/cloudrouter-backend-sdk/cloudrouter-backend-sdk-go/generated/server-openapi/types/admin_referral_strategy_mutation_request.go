package types

// Admin referral strategy mutation request schema exposed by Cloud Router.
type AdminReferralStrategyMutationRequest struct {
	Description string `json:"description"`
	EndsAt string `json:"endsAt"`
	MaxRewardsPerInviter int `json:"maxRewardsPerInviter"`
	Name string `json:"name"`
	RewardTarget string `json:"rewardTarget"`
	RewardType string `json:"rewardType"`
	RewardValue string `json:"rewardValue"`
	StartsAt string `json:"startsAt"`
	Status string `json:"status"`
	TriggerEvent string `json:"triggerEvent"`
}
