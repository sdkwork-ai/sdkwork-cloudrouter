package types

// Official pricing rate tier schema exposed by Cloud Router.
type OfficialPricingRateTier struct {
	CurrencyCode string `json:"currencyCode"`
	FlatAmount string `json:"flatAmount"`
	LowerBound string `json:"lowerBound"`
	TierCode string `json:"tierCode"`
	UnitPrice string `json:"unitPrice"`
	UnitSize string `json:"unitSize"`
	UpperBound string `json:"upperBound"`
}
