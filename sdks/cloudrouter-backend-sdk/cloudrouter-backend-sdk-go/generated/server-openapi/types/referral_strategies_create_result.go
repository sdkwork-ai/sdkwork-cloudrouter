package types

// Referral strategies create result schema exposed by Cloud Router.
type ReferralStrategiesCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
