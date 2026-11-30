package types

// Agents list result schema exposed by Cloud Router.
type AgentsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
