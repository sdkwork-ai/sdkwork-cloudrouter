package types

// Upstream resource group catalog item schema exposed by Cloud Router.
type UpstreamResourceGroupCatalogItem struct {
	Capabilities []string `json:"capabilities"`
	Description string `json:"description"`
	GroupCode string `json:"groupCode"`
	GroupName string `json:"groupName"`
	GroupType string `json:"groupType"`
	ResourceCount string `json:"resourceCount"`
	SelectionMode string `json:"selectionMode"`
	SortOrder string `json:"sortOrder"`
	VendorCodes []string `json:"vendorCodes"`
}
