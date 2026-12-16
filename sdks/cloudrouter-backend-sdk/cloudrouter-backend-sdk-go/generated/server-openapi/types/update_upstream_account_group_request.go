package types

// Update upstream account group request schema exposed by Cloud Router.
type UpdateUpstreamAccountGroupRequest struct {
	BillingSchedule UpstreamAccountGroupBillingSchedule `json:"billingSchedule"`
	Description string `json:"description"`
	Environment int `json:"environment"`
	FallbackMode string `json:"fallbackMode"`
	GroupName string `json:"groupName"`
	GroupType string `json:"groupType"`
	IsDefault bool `json:"isDefault"`
	Modalities []string `json:"modalities"`
	ModelBlacklist []map[string]interface{} `json:"modelBlacklist"`
	ModelWhitelist []map[string]interface{} `json:"modelWhitelist"`
	Priority int `json:"priority"`
	RoutingStrategy string `json:"routingStrategy"`
	SaleMultiplier string `json:"saleMultiplier"`
	Status int `json:"status"`
	SupportedModels []map[string]interface{} `json:"supportedModels"`
	SupportedVendors []string `json:"supportedVendors"`
	Tags []string `json:"tags"`
}
