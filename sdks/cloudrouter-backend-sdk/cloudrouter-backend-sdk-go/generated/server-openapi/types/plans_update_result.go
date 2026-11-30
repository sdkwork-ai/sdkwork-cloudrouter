package types

// Plans update result schema exposed by Cloud Router.
type PlansUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
