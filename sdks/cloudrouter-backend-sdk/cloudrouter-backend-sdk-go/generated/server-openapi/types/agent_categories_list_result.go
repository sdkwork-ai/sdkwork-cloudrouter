package types

// Agent categories list result schema exposed by Cloud Router.
type AgentCategoriesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
