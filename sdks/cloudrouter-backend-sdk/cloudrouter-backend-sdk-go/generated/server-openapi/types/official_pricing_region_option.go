package types

// Official pricing region option schema exposed by Cloud Router.
type OfficialPricingRegionOption struct {
	CurrencyCode string `json:"currencyCode"`
	IsGlobal bool `json:"isGlobal"`
	RateCount int `json:"rateCount"`
	RegionCode string `json:"regionCode"`
}
