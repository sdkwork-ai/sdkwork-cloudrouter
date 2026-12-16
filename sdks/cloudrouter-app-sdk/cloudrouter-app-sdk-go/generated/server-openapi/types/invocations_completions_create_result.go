package types

// Invocations completions create result schema exposed by Cloud Router.
type InvocationsCompletionsCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
