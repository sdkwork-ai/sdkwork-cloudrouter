package types

// Official products list result schema exposed by Cloud Router.
type OfficialProductsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
