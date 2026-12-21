package types

// OpenAI-compatible open ai recharge options envelope schema exposed by Cloud Router.
type OpenAiRechargeOptionsEnvelope struct {
	Code int `json:"code"`
	Data OpenAiRechargeOptions `json:"data"`
	TraceId string `json:"traceId"`
}
