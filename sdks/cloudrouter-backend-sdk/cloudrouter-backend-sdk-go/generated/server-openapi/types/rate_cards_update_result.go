package types

// Rate cards update result schema exposed by Cloud Router.
type RateCardsUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
