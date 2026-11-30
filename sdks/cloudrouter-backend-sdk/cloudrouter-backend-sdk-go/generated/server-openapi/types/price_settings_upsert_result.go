package types

// Price settings upsert result schema exposed by Cloud Router.
type PriceSettingsUpsertResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
