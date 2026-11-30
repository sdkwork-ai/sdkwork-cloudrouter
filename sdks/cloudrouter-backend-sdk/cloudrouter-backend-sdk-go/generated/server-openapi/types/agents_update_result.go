package types

// Agents update result schema exposed by Cloud Router.
type AgentsUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
