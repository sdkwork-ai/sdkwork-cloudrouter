package types

// Plans retrieve result schema exposed by Cloud Router.
type PlansRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
