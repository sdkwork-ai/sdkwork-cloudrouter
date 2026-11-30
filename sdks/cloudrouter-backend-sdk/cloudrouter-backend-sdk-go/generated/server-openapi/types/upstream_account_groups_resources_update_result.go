package types

// Upstream account groups resources update result schema exposed by Cloud Router.
type UpstreamAccountGroupsResourcesUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
