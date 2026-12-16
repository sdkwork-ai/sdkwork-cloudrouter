package types

// Invocations events list result schema exposed by Cloud Router.
type InvocationsEventsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
