package types

// Upstream accounts discover models result schema exposed by Cloud Router.
type UpstreamAccountsDiscoverModelsResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
