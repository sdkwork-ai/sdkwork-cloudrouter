package types

// One page of capability collections. Every collection carries its ordered capability items so the admin editor never needs a second read to open a collection.
type AiCollectionPage struct {
	Items []AiCollection `json:"items"`
	PageInfo PageInfo `json:"pageInfo"`
}
