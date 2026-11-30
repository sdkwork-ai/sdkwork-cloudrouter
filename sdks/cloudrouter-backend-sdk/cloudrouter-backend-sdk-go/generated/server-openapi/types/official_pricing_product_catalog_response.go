package types

// Official pricing product catalog response schema exposed by Cloud Router.
type OfficialPricingProductCatalogResponse struct {
	Groups []OfficialPricingProductGroupFacet `json:"groups"`
	Items []OfficialPricingProductGroup `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
	Regions []OfficialPricingProductRegionFacet `json:"regions"`
	Vendors []OfficialPricingProductVendorFacet `json:"vendors"`
}
