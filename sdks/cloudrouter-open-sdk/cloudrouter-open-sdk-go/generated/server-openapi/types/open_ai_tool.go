package types

// OpenAI-compatible open ai tool schema exposed by Cloud Router.
type OpenAiTool struct {
	Description string `json:"description"`
	Function OpenAiFunctionDefinition `json:"function"`
	Name string `json:"name"`
	Parameters OpenAiJsonSchema `json:"parameters"`
	Strict bool `json:"strict"`
	Type string `json:"type"`
}
