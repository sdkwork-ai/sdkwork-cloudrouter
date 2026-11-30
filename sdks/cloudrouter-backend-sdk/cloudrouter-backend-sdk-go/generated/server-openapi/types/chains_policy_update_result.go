package types

// Chains policy update result schema exposed by Cloud Router.
type ChainsPolicyUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
