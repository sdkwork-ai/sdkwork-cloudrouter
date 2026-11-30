package types

// Admin exchange rule list response schema exposed by Cloud Router.
type AdminExchangeRuleListResponse struct {
	Items []AdminExchangeRule `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
