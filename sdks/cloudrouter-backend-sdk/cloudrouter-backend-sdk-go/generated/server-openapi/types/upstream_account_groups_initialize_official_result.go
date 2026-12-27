package types

// Upstream account groups initialize official result schema exposed by Cloud Router.
type UpstreamAccountGroupsInitializeOfficialResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
