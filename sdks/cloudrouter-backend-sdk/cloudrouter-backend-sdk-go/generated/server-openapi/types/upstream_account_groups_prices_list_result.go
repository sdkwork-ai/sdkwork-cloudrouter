package types

// Upstream account groups prices list result schema exposed by Cloud Router.
type UpstreamAccountGroupsPricesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
