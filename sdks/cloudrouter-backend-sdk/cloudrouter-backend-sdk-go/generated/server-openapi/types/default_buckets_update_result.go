package types

// Default buckets update result schema exposed by Cloud Router.
type DefaultBucketsUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
