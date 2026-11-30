package types

// Collection categories list result schema exposed by Cloud Router.
type CollectionCategoriesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
