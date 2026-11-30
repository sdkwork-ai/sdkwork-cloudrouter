package types

// Pricing default region create request schema exposed by Cloud Router.
type PricingDefaultRegionCreateRequest struct {
	CatalogKey string `json:"catalogKey"`
	CurrencyCode string `json:"currencyCode"`
	DefaultRegionCode string `json:"defaultRegionCode"`
	Description string `json:"description"`
	EffectiveFrom string `json:"effectiveFrom"`
	EffectiveTo string `json:"effectiveTo"`
	ProductCode string `json:"productCode"`
	ProviderCode string `json:"providerCode"`
	ResourceCode string `json:"resourceCode"`
	VendorCode string `json:"vendorCode"`
}
