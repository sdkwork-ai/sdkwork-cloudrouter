package types

// Ai collection category create request schema exposed by Cloud Router.
type AiCollectionCategoryCreateRequest struct {
	CategoryCode string `json:"categoryCode"`
	CollectionKind string `json:"collectionKind"`
	Description string `json:"description"`
	IconRef string `json:"iconRef"`
	Name string `json:"name"`
	ParentId string `json:"parentId"`
	SortOrder int `json:"sortOrder"`
	Status string `json:"status"`
}
