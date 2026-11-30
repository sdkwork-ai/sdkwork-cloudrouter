package types

// Upstream account groups members update result schema exposed by Cloud Router.
type UpstreamAccountGroupsMembersUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
