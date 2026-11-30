package types

// Admin referral relation schema exposed by Cloud Router.
type AdminReferralRelation struct {
	ClaimedAt string `json:"claimedAt"`
	Id string `json:"id"`
	InviteCode string `json:"inviteCode"`
	Invitee string `json:"invitee"`
	Inviter string `json:"inviter"`
	RewardStatus string `json:"rewardStatus"`
	Source string `json:"source"`
}
