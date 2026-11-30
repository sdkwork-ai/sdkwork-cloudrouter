package types

// Recharge records list result schema exposed by Cloud Router.
type RechargeRecordsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
