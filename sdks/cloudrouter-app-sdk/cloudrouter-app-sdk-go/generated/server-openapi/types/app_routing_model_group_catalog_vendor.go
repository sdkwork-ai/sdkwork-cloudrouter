package types

// App routing model group catalog vendor schema exposed by Cloud Router.
type AppRoutingModelGroupCatalogVendor struct {
	Models []AppRoutingModelGroupCatalogModel `json:"models"`
	VendorCode string `json:"vendorCode"`
	VendorName string `json:"vendorName"`
}
