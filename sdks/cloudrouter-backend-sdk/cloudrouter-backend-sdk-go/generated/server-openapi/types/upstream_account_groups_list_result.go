package types

// Upstream account groups list result schema exposed by Cloud Router.
type UpstreamAccountGroupsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
