package types

// Plugins create result schema exposed by Cloud Router.
type PluginsCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
