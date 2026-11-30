package types

// Upstream suppliers auth methods list result schema exposed by Cloud Router.
type UpstreamSuppliersAuthMethodsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
