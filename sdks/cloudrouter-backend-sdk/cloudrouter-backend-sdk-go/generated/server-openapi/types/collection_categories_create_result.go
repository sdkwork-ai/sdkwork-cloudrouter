package types

// Collection categories create result schema exposed by Cloud Router.
type CollectionCategoriesCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
