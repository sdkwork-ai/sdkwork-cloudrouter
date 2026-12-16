package types


type ProblemDetail struct {
	Code SdkWorkPlatformErrorCode `json:"code"`
	Detail string `json:"detail"`
	Errors []FieldError `json:"errors"`
	I18nKey string `json:"i18nKey"`
	Instance string `json:"instance"`
	Locale string `json:"locale"`
	Status int `json:"status"`
	Title string `json:"title"`
	TraceId string `json:"traceId"`
	Type string `json:"type"`
}
