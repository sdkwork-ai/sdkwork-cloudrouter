package types

// Admin referral stat schema exposed by Cloud Router.
type AdminReferralStat struct {
	BonusAwarded string `json:"bonusAwarded"`
	Id string `json:"id"`
	Inviter string `json:"inviter"`
	Link string `json:"link"`
	TotalInvited string `json:"totalInvited"`
	TotalRevenue string `json:"totalRevenue"`
}
