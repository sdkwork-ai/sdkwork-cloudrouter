package types

// Upstream account groups retrieve result schema exposed by Cloud Router.
type UpstreamAccountGroupsRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
