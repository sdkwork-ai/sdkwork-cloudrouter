package types

// Upstream resource catalog item schema exposed by Cloud Router.
type UpstreamResourceCatalogItem struct {
	ApiEndpointCode string `json:"apiEndpointCode"`
	Capabilities []string `json:"capabilities"`
	Capability string `json:"capability"`
	DisplayName string `json:"displayName"`
	ModalityCode string `json:"modalityCode"`
	ResourceCode string `json:"resourceCode"`
	ResourceType string `json:"resourceType"`
	SortOrder string `json:"sortOrder"`
	VendorCode string `json:"vendorCode"`
}
