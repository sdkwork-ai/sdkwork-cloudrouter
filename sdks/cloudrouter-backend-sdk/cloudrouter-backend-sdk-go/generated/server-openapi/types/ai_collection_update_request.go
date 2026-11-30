package types

// Ai collection update request schema exposed by Cloud Router.
type AiCollectionUpdateRequest struct {
	CategoryId string `json:"categoryId"`
	Description string `json:"description"`
	Featured bool `json:"featured"`
	IconRef string `json:"iconRef"`
	Name string `json:"name"`
	SortOrder int `json:"sortOrder"`
	Status string `json:"status"`
	Summary string `json:"summary"`
	Tags []string `json:"tags"`
	Visibility string `json:"visibility"`
}
