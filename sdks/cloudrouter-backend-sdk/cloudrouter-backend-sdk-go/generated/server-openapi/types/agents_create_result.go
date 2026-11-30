package types

// Agents create result schema exposed by Cloud Router.
type AgentsCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
