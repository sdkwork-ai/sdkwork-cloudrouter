package types

// Upstream accounts credentials list result schema exposed by Cloud Router.
type UpstreamAccountsCredentialsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
