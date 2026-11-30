package types

// Admin pricing rule list response schema exposed by Cloud Router.
type AdminPricingRuleListResponse struct {
	Items []AdminPricingRule `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
