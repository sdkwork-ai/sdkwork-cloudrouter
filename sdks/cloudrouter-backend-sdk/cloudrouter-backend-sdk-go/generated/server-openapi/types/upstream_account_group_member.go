package types

// Upstream account group member schema exposed by Cloud Router.
type UpstreamAccountGroupMember struct {
	AccountCode string `json:"accountCode"`
	AccountId string `json:"accountId"`
	AccountName string `json:"accountName"`
	CostMultiplierOverride string `json:"costMultiplierOverride"`
	Enabled bool `json:"enabled"`
	Id string `json:"id"`
	Priority int `json:"priority"`
	RoutingWeight int `json:"routingWeight"`
	Status int `json:"status"`
}
