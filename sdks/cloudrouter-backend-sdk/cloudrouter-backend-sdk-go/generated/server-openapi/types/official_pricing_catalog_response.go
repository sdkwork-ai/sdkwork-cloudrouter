package types

// Official pricing catalog response schema exposed by Cloud Router.
type OfficialPricingCatalogResponse struct {
	Currencies []OfficialPricingValueFacet `json:"currencies"`
	Groups []OfficialPricingGroupFacet `json:"groups"`
	Items []OfficialPricingRate `json:"items"`
	Meters []OfficialPricingMeterFacet `json:"meters"`
	PageInfo PageInfo `json:"pageInfo"`
	Regions []OfficialPricingRegionFacet `json:"regions"`
	Vendors []OfficialPricingValueFacet `json:"vendors"`
}
