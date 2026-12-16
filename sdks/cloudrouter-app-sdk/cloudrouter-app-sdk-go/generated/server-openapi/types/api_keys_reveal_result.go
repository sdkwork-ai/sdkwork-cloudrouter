package types

// Api keys reveal result schema exposed by Cloud Router.
type ApiKeysRevealResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
