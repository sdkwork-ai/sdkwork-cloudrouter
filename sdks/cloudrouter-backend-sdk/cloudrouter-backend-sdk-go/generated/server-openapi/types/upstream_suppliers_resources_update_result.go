package types

// Upstream suppliers resources update result schema exposed by Cloud Router.
type UpstreamSuppliersResourcesUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
