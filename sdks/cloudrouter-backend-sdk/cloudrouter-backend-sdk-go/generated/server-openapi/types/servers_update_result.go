package types

// Servers update result schema exposed by Cloud Router.
type ServersUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
