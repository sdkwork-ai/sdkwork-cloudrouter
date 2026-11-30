package types

// Upstream resource catalog retrieve result schema exposed by Cloud Router.
type UpstreamResourceCatalogRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
