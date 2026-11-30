package types

// One page of collection categories, each carrying the number of collections filed under it.
type AiCollectionCategoryPage struct {
	Items []AiCollectionCategory `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
