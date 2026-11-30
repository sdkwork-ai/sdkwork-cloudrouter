package types

// Agents restore result schema exposed by Cloud Router.
type AgentsRestoreResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
