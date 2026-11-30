package types

// Data sources list result schema exposed by Cloud Router.
type DataSourcesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
