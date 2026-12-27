package types

// Upstream suppliers initialize result schema exposed by Cloud Router.
type UpstreamSuppliersInitializeResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
