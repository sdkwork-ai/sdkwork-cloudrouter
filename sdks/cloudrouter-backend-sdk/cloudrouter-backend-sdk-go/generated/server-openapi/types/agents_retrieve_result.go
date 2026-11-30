package types

// Agents retrieve result schema exposed by Cloud Router.
type AgentsRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
