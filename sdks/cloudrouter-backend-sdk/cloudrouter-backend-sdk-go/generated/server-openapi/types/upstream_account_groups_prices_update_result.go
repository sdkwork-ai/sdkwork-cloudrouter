package types

// Upstream account groups prices update result schema exposed by Cloud Router.
type UpstreamAccountGroupsPricesUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
