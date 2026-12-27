package types

// Upstream account group member input schema exposed by Cloud Router.
type UpstreamAccountGroupMemberInput struct {
	AccountId string `json:"accountId"`
	Enabled bool `json:"enabled"`
	Priority int `json:"priority"`
	RoutingWeight int `json:"routingWeight"`
	Status int `json:"status"`
	SupportedModels []UpstreamAccountGroupModelListEntry `json:"supportedModels"`
}
