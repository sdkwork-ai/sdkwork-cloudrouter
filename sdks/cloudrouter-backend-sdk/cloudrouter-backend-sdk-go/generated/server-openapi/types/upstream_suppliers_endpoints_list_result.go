package types

// Upstream suppliers endpoints list result schema exposed by Cloud Router.
type UpstreamSuppliersEndpointsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
