package types

// Referral strategies retrieve result schema exposed by Cloud Router.
type ReferralStrategiesRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
