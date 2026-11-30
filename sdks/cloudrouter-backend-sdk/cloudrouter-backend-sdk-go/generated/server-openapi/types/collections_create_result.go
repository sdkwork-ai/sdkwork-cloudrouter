package types

// Collections create result schema exposed by Cloud Router.
type CollectionsCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
