package types

// Admin referral strategy list response schema exposed by Cloud Router.
type AdminReferralStrategyListResponse struct {
	Items []AdminReferralStrategy `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
