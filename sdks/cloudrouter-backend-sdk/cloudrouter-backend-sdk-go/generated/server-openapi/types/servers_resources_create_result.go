package types

// Servers resources create result schema exposed by Cloud Router.
type ServersResourcesCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
