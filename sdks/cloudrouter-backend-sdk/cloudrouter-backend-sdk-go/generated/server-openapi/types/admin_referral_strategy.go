package types

// Admin referral strategy schema exposed by Cloud Router.
type AdminReferralStrategy struct {
	Description string `json:"description"`
	EndsAt string `json:"endsAt"`
	Id string `json:"id"`
	MaxRewardsPerInviter string `json:"maxRewardsPerInviter"`
	Name string `json:"name"`
	RewardTarget string `json:"rewardTarget"`
	RewardType string `json:"rewardType"`
	RewardValue string `json:"rewardValue"`
	StartsAt string `json:"startsAt"`
	Status string `json:"status"`
	TriggerEvent string `json:"triggerEvent"`
	UpdatedAt string `json:"updatedAt"`
}
