package types

// Upstream account groups explain result schema exposed by Cloud Router.
type UpstreamAccountGroupsExplainResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
