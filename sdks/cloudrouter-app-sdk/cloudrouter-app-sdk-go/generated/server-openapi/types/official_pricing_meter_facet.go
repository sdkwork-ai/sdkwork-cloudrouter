package types

// Official pricing meter facet schema exposed by Cloud Router.
type OfficialPricingMeterFacet struct {
	Code string `json:"code"`
	Count string `json:"count"`
	DisplayName string `json:"displayName"`
	Id string `json:"id"`
	UnitCode string `json:"unitCode"`
}
