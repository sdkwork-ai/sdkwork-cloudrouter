package types

// OpenAI-compatible open ai recharge order envelope schema exposed by Cloud Router.
type OpenAiRechargeOrderEnvelope struct {
	Code int `json:"code"`
	Data OpenAiRechargeOrder `json:"data"`
	TraceId string `json:"traceId"`
}
