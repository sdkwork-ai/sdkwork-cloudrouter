package types

// Upstream suppliers create result schema exposed by Cloud Router.
type UpstreamSuppliersCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
