package types

// Service registry discover retrieve result schema exposed by Cloud Router.
type ServiceRegistryDiscoverRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
