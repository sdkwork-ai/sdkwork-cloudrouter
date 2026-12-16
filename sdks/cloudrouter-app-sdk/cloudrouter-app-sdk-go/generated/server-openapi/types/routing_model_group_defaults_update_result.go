package types

// Routing model group defaults update result schema exposed by Cloud Router.
type RoutingModelGroupDefaultsUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
