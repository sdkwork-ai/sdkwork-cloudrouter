package types

// Upstream accounts create result schema exposed by Cloud Router.
type UpstreamAccountsCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
