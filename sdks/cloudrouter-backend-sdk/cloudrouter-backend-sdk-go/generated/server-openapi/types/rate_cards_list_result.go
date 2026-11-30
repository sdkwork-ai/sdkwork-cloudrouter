package types

// Rate cards list result schema exposed by Cloud Router.
type RateCardsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
