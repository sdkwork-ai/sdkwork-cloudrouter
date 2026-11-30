package types

// Servers create result schema exposed by Cloud Router.
type ServersCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
