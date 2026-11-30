package types

// Providers list result schema exposed by Cloud Router.
type ProvidersListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
