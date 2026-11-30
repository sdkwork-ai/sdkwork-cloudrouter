package types

// Default regions list result schema exposed by Cloud Router.
type DefaultRegionsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
