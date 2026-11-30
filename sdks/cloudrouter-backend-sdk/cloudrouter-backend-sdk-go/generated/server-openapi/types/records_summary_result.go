package types

// Records summary result schema exposed by Cloud Router.
type RecordsSummaryResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
