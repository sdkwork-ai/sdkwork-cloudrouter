package types

// Referral stats list result schema exposed by Cloud Router.
type ReferralStatsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
