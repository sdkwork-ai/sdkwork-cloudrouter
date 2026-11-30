package types

// Plugin categories create result schema exposed by Cloud Router.
type PluginCategoriesCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
