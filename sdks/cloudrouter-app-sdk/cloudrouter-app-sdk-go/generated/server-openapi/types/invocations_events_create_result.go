package types

// Invocations events create result schema exposed by Cloud Router.
type InvocationsEventsCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
