package types

// Create upstream account membership input schema exposed by Cloud Router.
type CreateUpstreamAccountMembershipInput struct {
	Enabled bool `json:"enabled"`
	GroupId string `json:"groupId"`
	Priority int `json:"priority"`
	RoutingWeight int `json:"routingWeight"`
	SupportedModels []UpstreamAccountGroupModelListEntry `json:"supportedModels"`
}
