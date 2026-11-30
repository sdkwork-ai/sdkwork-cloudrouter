package types

// Rate cards create result schema exposed by Cloud Router.
type RateCardsCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
