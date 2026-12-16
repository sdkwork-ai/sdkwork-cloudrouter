package types

// Routing model group defaults retrieve result schema exposed by Cloud Router.
type RoutingModelGroupDefaultsRetrieveResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
