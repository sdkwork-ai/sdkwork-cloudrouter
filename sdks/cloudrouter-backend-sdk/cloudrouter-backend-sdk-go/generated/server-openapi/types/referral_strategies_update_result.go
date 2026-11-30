package types

// Referral strategies update result schema exposed by Cloud Router.
type ReferralStrategiesUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
