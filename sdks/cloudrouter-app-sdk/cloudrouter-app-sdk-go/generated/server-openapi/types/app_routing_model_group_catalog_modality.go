package types

// App routing model group catalog modality schema exposed by Cloud Router.
type AppRoutingModelGroupCatalogModality struct {
	Modality string `json:"modality"`
	Vendors []AppRoutingModelGroupCatalogVendor `json:"vendors"`
}
