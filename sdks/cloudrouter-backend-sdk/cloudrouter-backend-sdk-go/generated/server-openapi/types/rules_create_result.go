package types

// Rules create result schema exposed by Cloud Router.
type RulesCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
