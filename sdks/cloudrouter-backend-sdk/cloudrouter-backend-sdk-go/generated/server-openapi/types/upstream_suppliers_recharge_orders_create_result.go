package types

// Upstream suppliers recharge orders create result schema exposed by Cloud Router.
type UpstreamSuppliersRechargeOrdersCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
