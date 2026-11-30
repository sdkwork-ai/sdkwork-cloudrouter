package types

// Plans list result schema exposed by Cloud Router.
type PlansListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
