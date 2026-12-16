package types

// App routing model group catalog schema exposed by Cloud Router.
type AppRoutingModelGroupCatalog struct {
	Modalities []AppRoutingModelGroupCatalogModality `json:"modalities"`
}
