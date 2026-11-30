package types

// Servers list result schema exposed by Cloud Router.
type ServersListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
