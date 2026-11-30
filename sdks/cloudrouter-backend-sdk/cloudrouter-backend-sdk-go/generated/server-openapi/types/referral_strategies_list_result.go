package types

// Referral strategies list result schema exposed by Cloud Router.
type ReferralStrategiesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
