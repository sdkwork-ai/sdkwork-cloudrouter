package types

// Upstream suppliers update result schema exposed by Cloud Router.
type UpstreamSuppliersUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
