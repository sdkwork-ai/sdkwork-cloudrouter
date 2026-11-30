package types

// Plugins list result schema exposed by Cloud Router.
type PluginsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
