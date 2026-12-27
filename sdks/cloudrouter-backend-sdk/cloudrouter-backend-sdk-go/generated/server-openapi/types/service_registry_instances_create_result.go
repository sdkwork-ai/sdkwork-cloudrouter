package types

// Service registry instances create result schema exposed by Cloud Router.
type ServiceRegistryInstancesCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
