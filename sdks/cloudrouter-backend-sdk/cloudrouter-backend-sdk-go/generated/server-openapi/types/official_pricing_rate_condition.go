package types

// Official pricing rate condition schema exposed by Cloud Router.
type OfficialPricingRateCondition struct {
	DimensionCode string `json:"dimensionCode"`
	OperatorCode string `json:"operatorCode"`
	Value string `json:"value"`
}
