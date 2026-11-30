package types

// Upstream accounts resources list result schema exposed by Cloud Router.
type UpstreamAccountsResourcesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
