package types

// OpenAI-compatible open ai model group list schema exposed by Cloud Router.
type OpenAiModelGroupList struct {
	Data []OpenAiModelGroup `json:"data"`
	Object string `json:"object"`
}
