package types

// Official pricing rate schema exposed by Cloud Router.
type OfficialPricingRate struct {
	ApiFormat string `json:"apiFormat"`
	Billability string `json:"billability"`
	CalculationMode string `json:"calculationMode"`
	Capabilities []string `json:"capabilities"`
	CatalogKey string `json:"catalogKey"`
	ChargeTiming string `json:"chargeTiming"`
	Conditions []OfficialPricingRateCondition `json:"conditions"`
	ContextTokens string `json:"contextTokens"`
	CurrencyCode string `json:"currencyCode"`
	EffectiveFrom string `json:"effectiveFrom"`
	EffectiveTo string `json:"effectiveTo"`
	EndpointCode string `json:"endpointCode"`
	Formula OfficialPricingFormula `json:"formula"`
	GroupCodes []string `json:"groupCodes"`
	InputModalities []string `json:"inputModalities"`
	MaxInputTokens string `json:"maxInputTokens"`
	MaxOutputTokens string `json:"maxOutputTokens"`
	MeterCode string `json:"meterCode"`
	MeterDisplayName string `json:"meterDisplayName"`
	MinimumQuantity string `json:"minimumQuantity"`
	OperationCode string `json:"operationCode"`
	OperationDisplayName string `json:"operationDisplayName"`
	OperationKind string `json:"operationKind"`
	OutputModalities []string `json:"outputModalities"`
	PriceBookCode string `json:"priceBookCode"`
	PriceBookVersion string `json:"priceBookVersion"`
	Priority int `json:"priority"`
	ProductCode string `json:"productCode"`
	ProductDisplayName string `json:"productDisplayName"`
	ProductKind string `json:"productKind"`
	ProviderCode string `json:"providerCode"`
	QuantityAggregation string `json:"quantityAggregation"`
	QuantityKind string `json:"quantityKind"`
	QuantityStep string `json:"quantityStep"`
	RateCode string `json:"rateCode"`
	RateHash string `json:"rateHash"`
	RateVariant string `json:"rateVariant"`
	RegionCode string `json:"regionCode"`
	ResourceCode string `json:"resourceCode"`
	ResourceType string `json:"resourceType"`
	Schedule map[string]interface{} `json:"schedule"`
	SourceObservedAt string `json:"sourceObservedAt"`
	SourceUrl string `json:"sourceUrl"`
	SupportsJsonSchema bool `json:"supportsJsonSchema"`
	SupportsStreaming bool `json:"supportsStreaming"`
	SupportsTools bool `json:"supportsTools"`
	Tiers []OfficialPricingRateTier `json:"tiers"`
	UnitCode string `json:"unitCode"`
	UnitPrice string `json:"unitPrice"`
	UnitSize string `json:"unitSize"`
	UsageScopes []string `json:"usageScopes"`
	VendorCode string `json:"vendorCode"`
}
