package types

// Upstream account group tags list result schema exposed by Cloud Router.
type UpstreamAccountGroupTagsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
