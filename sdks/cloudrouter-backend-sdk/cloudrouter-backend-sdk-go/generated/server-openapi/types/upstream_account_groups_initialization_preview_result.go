package types

// Upstream account groups initialization preview result schema exposed by Cloud Router.
type UpstreamAccountGroupsInitializationPreviewResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
