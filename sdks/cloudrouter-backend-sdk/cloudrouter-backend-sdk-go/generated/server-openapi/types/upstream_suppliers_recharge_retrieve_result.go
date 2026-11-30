package types

// Upstream suppliers recharge retrieve result schema exposed by Cloud Router.
type UpstreamSuppliersRechargeRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
