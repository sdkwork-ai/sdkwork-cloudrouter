package types

// Agents status create result schema exposed by Cloud Router.
type AgentsStatusCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
