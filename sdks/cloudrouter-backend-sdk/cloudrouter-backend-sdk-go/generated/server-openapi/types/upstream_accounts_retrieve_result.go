package types

// Upstream accounts retrieve result schema exposed by Cloud Router.
type UpstreamAccountsRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
