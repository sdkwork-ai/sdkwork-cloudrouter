package types

// Service registry services retrieve result schema exposed by Cloud Router.
type ServiceRegistryServicesRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
