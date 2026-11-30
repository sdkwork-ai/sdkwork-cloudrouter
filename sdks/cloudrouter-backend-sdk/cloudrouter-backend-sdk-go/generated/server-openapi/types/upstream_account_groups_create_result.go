package types

// Upstream account groups create result schema exposed by Cloud Router.
type UpstreamAccountGroupsCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
