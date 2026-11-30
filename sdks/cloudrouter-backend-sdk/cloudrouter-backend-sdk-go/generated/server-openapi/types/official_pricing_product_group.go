package types

// Official pricing product group schema exposed by Cloud Router.
type OfficialPricingProductGroup struct {
	AvailableRegions []OfficialPricingRegionOption `json:"availableRegions"`
	CatalogKey string `json:"catalogKey"`
	CurrencyCode string `json:"currencyCode"`
	DefaultRegionCode string `json:"defaultRegionCode"`
	GroupCodes []string `json:"groupCodes"`
	GroupKey string `json:"groupKey"`
	PriceBookCode string `json:"priceBookCode"`
	PriceBookVersion string `json:"priceBookVersion"`
	ProductCode string `json:"productCode"`
	ProductDisplayName string `json:"productDisplayName"`
	ProductKind string `json:"productKind"`
	ProviderCode string `json:"providerCode"`
	Rates []OfficialPricingRate `json:"rates"`
	RegionCode string `json:"regionCode"`
	RegionFallback bool `json:"regionFallback"`
	ResourceCode string `json:"resourceCode"`
	ResourceDisplayName string `json:"resourceDisplayName"`
	ResourceType string `json:"resourceType"`
	VendorCode string `json:"vendorCode"`
}
