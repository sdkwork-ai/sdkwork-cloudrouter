package types


type FieldError struct {
	Code int `json:"code"`
	Field string `json:"field"`
	I18nKey string `json:"i18nKey"`
	Message string `json:"message"`
	Params map[string]string `json:"params"`
}
