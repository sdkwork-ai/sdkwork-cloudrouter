package types

// Upstream accounts credentials create result schema exposed by Cloud Router.
type UpstreamAccountsCredentialsCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
