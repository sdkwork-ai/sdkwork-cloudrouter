package types

// Agent categories update result schema exposed by Cloud Router.
type AgentCategoriesUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
