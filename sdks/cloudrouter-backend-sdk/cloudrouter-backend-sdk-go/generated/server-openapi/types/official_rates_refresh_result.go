package types

// Official rates refresh result schema exposed by Cloud Router.
type OfficialRatesRefreshResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
