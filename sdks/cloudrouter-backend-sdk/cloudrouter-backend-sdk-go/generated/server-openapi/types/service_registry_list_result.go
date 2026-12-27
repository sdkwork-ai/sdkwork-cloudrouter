package types

// Service registry list result schema exposed by Cloud Router.
type ServiceRegistryListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
