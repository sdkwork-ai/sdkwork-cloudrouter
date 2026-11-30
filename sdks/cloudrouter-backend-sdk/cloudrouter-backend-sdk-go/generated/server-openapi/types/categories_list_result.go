package types

// Categories list result schema exposed by Cloud Router.
type CategoriesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
