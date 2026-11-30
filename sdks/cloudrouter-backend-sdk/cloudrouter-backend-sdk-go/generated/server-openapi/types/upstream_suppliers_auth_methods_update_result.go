package types

// Upstream suppliers auth methods update result schema exposed by Cloud Router.
type UpstreamSuppliersAuthMethodsUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
