package types

// Upstream account group tags create result schema exposed by Cloud Router.
type UpstreamAccountGroupTagsCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
