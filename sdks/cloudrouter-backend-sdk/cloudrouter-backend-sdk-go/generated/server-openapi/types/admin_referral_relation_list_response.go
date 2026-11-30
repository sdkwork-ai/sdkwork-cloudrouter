package types

// Admin referral relation list response schema exposed by Cloud Router.
type AdminReferralRelationListResponse struct {
	Items []AdminReferralRelation `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
