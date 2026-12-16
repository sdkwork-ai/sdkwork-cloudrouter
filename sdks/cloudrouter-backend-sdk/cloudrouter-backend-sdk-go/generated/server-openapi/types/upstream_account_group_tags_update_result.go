package types

// Upstream account group tags update result schema exposed by Cloud Router.
type UpstreamAccountGroupTagsUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
