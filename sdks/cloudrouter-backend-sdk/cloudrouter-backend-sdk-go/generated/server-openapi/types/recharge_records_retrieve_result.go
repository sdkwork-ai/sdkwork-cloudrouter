package types

// Recharge records retrieve result schema exposed by Cloud Router.
type RechargeRecordsRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
