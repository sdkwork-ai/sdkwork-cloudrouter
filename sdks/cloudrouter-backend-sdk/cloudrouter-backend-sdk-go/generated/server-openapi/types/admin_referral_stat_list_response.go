package types

// Admin referral stat list response schema exposed by Cloud Router.
type AdminReferralStatListResponse struct {
	Items []AdminReferralStat `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
