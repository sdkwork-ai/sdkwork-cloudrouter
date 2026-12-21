package types

// Problem detail schema exposed by Cloud Router.
type ProblemDetail struct {
	Code int `json:"code"`
	Detail string `json:"detail"`
	I18nKey string `json:"i18nKey"`
	Status int `json:"status"`
	Title string `json:"title"`
	TraceId string `json:"traceId"`
}
