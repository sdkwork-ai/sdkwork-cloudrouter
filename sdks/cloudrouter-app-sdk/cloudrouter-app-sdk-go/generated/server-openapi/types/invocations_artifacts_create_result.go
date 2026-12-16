package types

// Invocations artifacts create result schema exposed by Cloud Router.
type InvocationsArtifactsCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
