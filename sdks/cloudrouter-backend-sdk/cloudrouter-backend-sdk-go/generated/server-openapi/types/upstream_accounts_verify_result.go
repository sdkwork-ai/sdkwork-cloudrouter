package types

// Upstream accounts verify result schema exposed by Cloud Router.
type UpstreamAccountsVerifyResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
