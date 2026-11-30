package types

// Ai collection category schema exposed by Cloud Router.
type AiCollectionCategory struct {
	CategoryCode string `json:"categoryCode"`
	CollectionCount string `json:"collectionCount"`
	CollectionKind string `json:"collectionKind"`
	CreatedAt string `json:"createdAt"`
	Description string `json:"description"`
	IconRef string `json:"iconRef"`
	Id string `json:"id"`
	IsSystem bool `json:"isSystem"`
	Name string `json:"name"`
	ParentId string `json:"parentId"`
	SortOrder int `json:"sortOrder"`
	Status string `json:"status"`
	UpdatedAt string `json:"updatedAt"`
}
