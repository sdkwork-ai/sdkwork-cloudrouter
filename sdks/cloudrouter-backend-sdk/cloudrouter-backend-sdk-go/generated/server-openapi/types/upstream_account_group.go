package types

// Upstream account group schema exposed by Cloud Router.
type UpstreamAccountGroup struct {
	BillingSchedule UpstreamAccountGroupBillingSchedule `json:"billingSchedule"`
	Description string `json:"description"`
	Environment int `json:"environment"`
	FallbackMode string `json:"fallbackMode"`
	GroupCode string `json:"groupCode"`
	GroupName string `json:"groupName"`
	GroupNameI18n string `json:"groupNameI18n"`
	GroupType string `json:"groupType"`
	Id string `json:"id"`
	IsDefault bool `json:"isDefault"`
	Modalities []string `json:"modalities"`
	ModelBlacklist []UpstreamAccountGroupModelListEntry `json:"modelBlacklist"`
	ModelWhitelist []UpstreamAccountGroupModelListEntry `json:"modelWhitelist"`
	Priority int `json:"priority"`
	RoutingStrategy string `json:"routingStrategy"`
	SaleMultiplier string `json:"saleMultiplier"`
	Status int `json:"status"`
	SupportedModels []UpstreamAccountGroupModelListEntry `json:"supportedModels"`
	SupportedVendors []string `json:"supportedVendors"`
	Tags []string `json:"tags"`
	Version string `json:"version"`
}
