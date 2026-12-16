package types

// Upstream accounts credentials reactivate result schema exposed by Cloud Router.
type UpstreamAccountsCredentialsReactivateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
