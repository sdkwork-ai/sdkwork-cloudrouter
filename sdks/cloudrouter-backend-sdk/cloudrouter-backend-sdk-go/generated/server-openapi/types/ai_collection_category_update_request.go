package types

// Ai collection category update request schema exposed by Cloud Router.
type AiCollectionCategoryUpdateRequest struct {
	Description string `json:"description"`
	IconRef string `json:"iconRef"`
	Name string `json:"name"`
	ParentId string `json:"parentId"`
	SortOrder int `json:"sortOrder"`
	Status string `json:"status"`
}
