package types

// Admin default region item schema exposed by Cloud Router.
type AdminDefaultRegionItem struct {
	CatalogKey string `json:"catalogKey"`
	CreatedAt string `json:"createdAt"`
	CurrencyCode string `json:"currencyCode"`
	DefaultRegionCode string `json:"defaultRegionCode"`
	Description string `json:"description"`
	EffectiveFrom string `json:"effectiveFrom"`
	EffectiveTo string `json:"effectiveTo"`
	Id string `json:"id"`
	ProductCode string `json:"productCode"`
	ProviderCode string `json:"providerCode"`
	ResourceCode string `json:"resourceCode"`
	Status string `json:"status"`
	UpdatedAt string `json:"updatedAt"`
	VendorCode string `json:"vendorCode"`
	Version string `json:"version"`
}
