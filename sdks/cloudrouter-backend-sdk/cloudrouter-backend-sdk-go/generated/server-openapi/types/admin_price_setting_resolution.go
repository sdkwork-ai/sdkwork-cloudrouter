package types

// Admin price setting resolution schema exposed by Cloud Router.
type AdminPriceSettingResolution struct {
	CurrencyCode string `json:"currencyCode"`
	Official AdminOfficialRateAnchor `json:"official"`
	PricingPlanCode string `json:"pricingPlanCode"`
	PricingPlanId string `json:"pricingPlanId"`
	RegionCode string `json:"regionCode"`
	RegionFallback bool `json:"regionFallback"`
	ResolvedUnitPrice string `json:"resolvedUnitPrice"`
	Rule AdminPricingRule `json:"rule"`
	Source string `json:"source"`
}
