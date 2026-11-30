package types

// Referral relations list result schema exposed by Cloud Router.
type ReferralRelationsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
