package types

// Upstream suppliers resources list result schema exposed by Cloud Router.
type UpstreamSuppliersResourcesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
