package types

// Plans create result schema exposed by Cloud Router.
type PlansCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
