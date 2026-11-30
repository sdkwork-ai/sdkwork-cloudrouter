package types

// Upstream suppliers retrieve result schema exposed by Cloud Router.
type UpstreamSuppliersRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
