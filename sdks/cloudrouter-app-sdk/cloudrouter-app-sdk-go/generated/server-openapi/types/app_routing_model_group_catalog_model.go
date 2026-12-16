package types

// App routing model group catalog model schema exposed by Cloud Router.
type AppRoutingModelGroupCatalogModel struct {
	CatalogKey string `json:"catalogKey"`
	DefaultGroupCodes []string `json:"defaultGroupCodes"`
	DefaultSource string `json:"defaultSource"`
	DisplayName string `json:"displayName"`
	Groups []AppRoutingModelGroupOption `json:"groups"`
	Modalities []string `json:"modalities"`
	Model string `json:"model"`
	VendorCode string `json:"vendorCode"`
}
