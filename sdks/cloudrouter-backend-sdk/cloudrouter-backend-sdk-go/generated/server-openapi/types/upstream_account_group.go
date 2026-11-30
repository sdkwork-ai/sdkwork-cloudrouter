package types

// Upstream account group schema exposed by Cloud Router.
type UpstreamAccountGroup struct {
	CostMultiplier string `json:"costMultiplier"`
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
	Tags []string `json:"tags"`
	UpdatedAt string `json:"updatedAt"`
	Uuid string `json:"uuid"`
	VendorCode string `json:"vendorCode"`
	Version string `json:"version"`
}
