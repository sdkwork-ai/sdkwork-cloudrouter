package types

// Upstream accounts list result schema exposed by Cloud Router.
type UpstreamAccountsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
