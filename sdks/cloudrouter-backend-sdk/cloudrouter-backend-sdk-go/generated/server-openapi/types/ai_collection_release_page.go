package types

// One page of immutable publish releases for a collection, newest first.
type AiCollectionReleasePage struct {
	Items []AiCollectionRelease `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
