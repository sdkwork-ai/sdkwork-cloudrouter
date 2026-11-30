package types

// Servers connectors list result schema exposed by Cloud Router.
type ServersConnectorsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
