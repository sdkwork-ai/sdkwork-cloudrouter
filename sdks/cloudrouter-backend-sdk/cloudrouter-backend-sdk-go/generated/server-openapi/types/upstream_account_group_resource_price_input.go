package types

// Upstream account group resource price input schema exposed by Cloud Router.
type UpstreamAccountGroupResourcePriceInput struct {
	BillingSchedule UpstreamAccountGroupBillingSchedule `json:"billingSchedule"`
	CatalogKey string `json:"catalogKey"`
	CurrencyCode string `json:"currencyCode"`
	EffectiveFrom string `json:"effectiveFrom"`
	EffectiveTo string `json:"effectiveTo"`
	Id string `json:"id"`
	MarkupAmount string `json:"markupAmount"`
	MeterCode string `json:"meterCode"`
	Multiplier string `json:"multiplier"`
	OperationCode string `json:"operationCode"`
	PriceMode string `json:"priceMode"`
	ProviderCode string `json:"providerCode"`
	RegionCode string `json:"regionCode"`
	ResourceType string `json:"resourceType"`
	UnitPriceOverride string `json:"unitPriceOverride"`
}
