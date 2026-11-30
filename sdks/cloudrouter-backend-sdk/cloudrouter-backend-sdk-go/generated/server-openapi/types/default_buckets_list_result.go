package types

// Default buckets list result schema exposed by Cloud Router.
type DefaultBucketsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
