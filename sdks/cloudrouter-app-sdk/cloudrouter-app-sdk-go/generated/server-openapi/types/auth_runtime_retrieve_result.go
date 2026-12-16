package types

// Auth runtime retrieve result schema exposed by Cloud Router.
type AuthRuntimeRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
