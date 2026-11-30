package types

// Price settings retrieve result schema exposed by Cloud Router.
type PriceSettingsRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
