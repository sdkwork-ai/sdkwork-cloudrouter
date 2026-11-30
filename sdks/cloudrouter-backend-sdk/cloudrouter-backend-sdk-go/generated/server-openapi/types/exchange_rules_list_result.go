package types

// Exchange rules list result schema exposed by Cloud Router.
type ExchangeRulesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
