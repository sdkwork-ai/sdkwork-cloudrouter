package types

// Number of enabled items per capability type; useful for the list badges without walking the item array.
type AiCollectionCapabilityCounts struct {
	Agent string `json:"agent"`
	Mcp string `json:"mcp"`
	Plugin string `json:"plugin"`
	Skill string `json:"skill"`
}
