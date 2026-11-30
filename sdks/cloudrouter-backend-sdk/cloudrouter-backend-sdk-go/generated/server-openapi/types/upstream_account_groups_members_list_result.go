package types

// Upstream account groups members list result schema exposed by Cloud Router.
type UpstreamAccountGroupsMembersListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
