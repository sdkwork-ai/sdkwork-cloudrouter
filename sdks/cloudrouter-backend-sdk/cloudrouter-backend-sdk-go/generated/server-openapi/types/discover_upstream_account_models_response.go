package types

// Discover upstream account models response schema exposed by Cloud Router.
type DiscoverUpstreamAccountModelsResponse struct {
	AccountId string `json:"accountId"`
	AuthMethodCode string `json:"authMethodCode"`
	BaseUrl string `json:"baseUrl"`
	DiscoveredAt string `json:"discoveredAt"`
	LatencyMs string `json:"latencyMs"`
	Models []string `json:"models"`
	StatusCode int `json:"statusCode"`
	SupplierCode string `json:"supplierCode"`
	SupplierId string `json:"supplierId"`
}
