package types

// Admin pricing plan list response schema exposed by Cloud Router.
type AdminPricingPlanListResponse struct {
	Items []AdminPricingPlan `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
