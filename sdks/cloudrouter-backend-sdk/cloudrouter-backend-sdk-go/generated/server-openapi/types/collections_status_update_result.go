package types

// Collections status update result schema exposed by Cloud Router.
type CollectionsStatusUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
