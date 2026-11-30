package types

// Collections update result schema exposed by Cloud Router.
type CollectionsUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
