package types

// Records summary retrieve result schema exposed by Cloud Router.
type RecordsSummaryRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
