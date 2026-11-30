package types

// Plugin categories list result schema exposed by Cloud Router.
type PluginCategoriesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
