package types

// Upstream suppliers endpoints update result schema exposed by Cloud Router.
type UpstreamSuppliersEndpointsUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
