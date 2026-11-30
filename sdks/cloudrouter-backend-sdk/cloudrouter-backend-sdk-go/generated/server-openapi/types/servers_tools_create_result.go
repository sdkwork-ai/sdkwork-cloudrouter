package types

// Servers tools create result schema exposed by Cloud Router.
type ServersToolsCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
