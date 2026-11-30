package types

// Upstream accounts update result schema exposed by Cloud Router.
type UpstreamAccountsUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
