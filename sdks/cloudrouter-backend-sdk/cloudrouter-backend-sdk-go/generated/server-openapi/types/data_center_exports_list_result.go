package types

// Data center exports list result schema exposed by Cloud Router.
type DataCenterExportsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
