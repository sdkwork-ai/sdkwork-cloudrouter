package types

// Upstream route explain candidate schema exposed by Cloud Router.
type UpstreamRouteExplainCandidate struct {
	AccountGroupCode string `json:"accountGroupCode"`
	AccountGroupId string `json:"accountGroupId"`
	AccountId string `json:"accountId"`
	ApiCode string `json:"apiCode"`
	CatalogKey string `json:"catalogKey"`
	Kind string `json:"kind"`
	PricingPlanCode string `json:"pricingPlanCode"`
	ProviderModel string `json:"providerModel"`
	RegionCode string `json:"regionCode"`
	RequestedModel string `json:"requestedModel"`
	SupplierCode string `json:"supplierCode"`
	TimeoutMs string `json:"timeoutMs"`
}
