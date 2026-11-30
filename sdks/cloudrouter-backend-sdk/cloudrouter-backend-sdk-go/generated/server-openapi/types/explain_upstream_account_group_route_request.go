package types

// Explain upstream account group route request schema exposed by Cloud Router.
type ExplainUpstreamAccountGroupRouteRequest struct {
	ApiCode string `json:"apiCode"`
	ApiKeyId string `json:"apiKeyId"`
	BillingMeter string `json:"billingMeter"`
	Capability string `json:"capability"`
	CatalogKey string `json:"catalogKey"`
	Model string `json:"model"`
	ResourceCode string `json:"resourceCode"`
	RouteKey string `json:"routeKey"`
}
