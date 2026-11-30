package types

// Upstream account groups resources list result schema exposed by Cloud Router.
type UpstreamAccountGroupsResourcesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
