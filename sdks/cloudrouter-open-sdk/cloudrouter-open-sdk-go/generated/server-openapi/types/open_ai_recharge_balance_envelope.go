package types

// OpenAI-compatible open ai recharge balance envelope schema exposed by Cloud Router.
type OpenAiRechargeBalanceEnvelope struct {
	Code int `json:"code"`
	Data OpenAiRechargeBalance `json:"data"`
	TraceId string `json:"traceId"`
}
