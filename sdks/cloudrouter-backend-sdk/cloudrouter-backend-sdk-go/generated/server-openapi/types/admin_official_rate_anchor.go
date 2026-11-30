package types

// Official catalog rate row a price setting anchors on, loaded under the official catalog scope (0, 0) with an active official_reference book.
type AdminOfficialRateAnchor struct {
	CatalogKey string `json:"catalogKey"`
	CurrencyCode string `json:"currencyCode"`
	EffectiveFrom string `json:"effectiveFrom"`
	EffectiveTo string `json:"effectiveTo"`
	MeterCode string `json:"meterCode"`
	MeterDisplayName string `json:"meterDisplayName"`
	OperationCode string `json:"operationCode"`
	ProductCode string `json:"productCode"`
	ProviderCode string `json:"providerCode"`
	RateCode string `json:"rateCode"`
	RegionCode string `json:"regionCode"`
	ResourceCode string `json:"resourceCode"`
	ResourceType string `json:"resourceType"`
	UnitCode string `json:"unitCode"`
	UnitPrice string `json:"unitPrice"`
	UnitSize string `json:"unitSize"`
	VendorCode string `json:"vendorCode"`
}
