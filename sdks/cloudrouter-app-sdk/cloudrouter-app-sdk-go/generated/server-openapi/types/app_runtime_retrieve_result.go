package types

// App runtime retrieve result schema exposed by Cloud Router.
type AppRuntimeRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
