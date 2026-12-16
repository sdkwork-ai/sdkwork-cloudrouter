package types

// Invocations artifacts list result schema exposed by Cloud Router.
type InvocationsArtifactsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
