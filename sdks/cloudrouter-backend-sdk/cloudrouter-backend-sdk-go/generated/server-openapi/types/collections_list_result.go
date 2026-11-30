package types

// Collections list result schema exposed by Cloud Router.
type CollectionsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
