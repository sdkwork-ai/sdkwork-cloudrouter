package types

// Upstream accounts initialize defaults result schema exposed by Cloud Router.
type UpstreamAccountsInitializeDefaultsResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
