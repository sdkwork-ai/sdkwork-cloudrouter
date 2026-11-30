package types

// Upstream suppliers list result schema exposed by Cloud Router.
type UpstreamSuppliersListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
