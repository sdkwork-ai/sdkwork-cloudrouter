package types

// App routing account group schema exposed by Cloud Router.
type AppRoutingAccountGroup struct {
	Authorized bool `json:"authorized"`
	AvailableAccountCount string `json:"availableAccountCount"`
	Description string `json:"description"`
	FallbackMode string `json:"fallbackMode"`
	GroupCode string `json:"groupCode"`
	GroupName string `json:"groupName"`
	Id string `json:"id"`
	MemberAccountCount string `json:"memberAccountCount"`
	Modalities []string `json:"modalities"`
	ResourceCodes []string `json:"resourceCodes"`
	ResourceGroupCodes []string `json:"resourceGroupCodes"`
	RoutingStrategy string `json:"routingStrategy"`
	SaleMultiplier string `json:"saleMultiplier"`
	Status string `json:"status"`
	SupportedModels []AppRoutingSupportedModelEntry `json:"supportedModels"`
	SupportedVendors []string `json:"supportedVendors"`
	Tags []string `json:"tags"`
	VendorCode string `json:"vendorCode"`
}
