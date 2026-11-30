package types

// Ai collection create request schema exposed by Cloud Router.
type AiCollectionCreateRequest struct {
	CategoryId string `json:"categoryId"`
	CollectionKey string `json:"collectionKey"`
	CollectionKind string `json:"collectionKind"`
	Description string `json:"description"`
	Featured bool `json:"featured"`
	IconRef string `json:"iconRef"`
	Items []AiCollectionItemInput `json:"items"`
	Name string `json:"name"`
	SortOrder int `json:"sortOrder"`
	Summary string `json:"summary"`
	Tags []string `json:"tags"`
	Visibility string `json:"visibility"`
}
