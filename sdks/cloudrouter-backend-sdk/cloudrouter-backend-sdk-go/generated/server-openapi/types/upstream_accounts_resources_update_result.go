package types

// Upstream accounts resources update result schema exposed by Cloud Router.
type UpstreamAccountsResourcesUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
