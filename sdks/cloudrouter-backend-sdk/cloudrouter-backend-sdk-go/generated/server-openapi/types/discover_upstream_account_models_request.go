package types

// Discover upstream account models request schema exposed by Cloud Router.
type DiscoverUpstreamAccountModelsRequest struct {
	AccountId string `json:"accountId"`
	ApiKey string `json:"apiKey"`
	AuthMethodCode string `json:"authMethodCode"`
	BaseUrl string `json:"baseUrl"`
	SupplierId string `json:"supplierId"`
	TimeoutMs int `json:"timeoutMs"`
}
