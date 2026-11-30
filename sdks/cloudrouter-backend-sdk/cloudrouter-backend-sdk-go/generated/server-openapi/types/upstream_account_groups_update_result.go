package types

// Upstream account groups update result schema exposed by Cloud Router.
type UpstreamAccountGroupsUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
