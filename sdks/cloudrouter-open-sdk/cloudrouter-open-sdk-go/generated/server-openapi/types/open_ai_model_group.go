package types

// OpenAI-compatible open ai model group schema exposed by Cloud Router.
type OpenAiModelGroup struct {
	Code string `json:"code"`
	DefaultForModel bool `json:"defaultForModel"`
	Id string `json:"id"`
	Name string `json:"name"`
	SaleMultiplier string `json:"saleMultiplier"`
}
