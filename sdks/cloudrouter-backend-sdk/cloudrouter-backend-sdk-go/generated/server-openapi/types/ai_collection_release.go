package types

// Ai collection release schema exposed by Cloud Router.
type AiCollectionRelease struct {
	CreatedAt string `json:"createdAt"`
	Id string `json:"id"`
	ItemCount string `json:"itemCount"`
	Name string `json:"name"`
	Notes string `json:"notes"`
	PublishedAt string `json:"publishedAt"`
	PublishedBy string `json:"publishedBy"`
	ReleaseNo int `json:"releaseNo"`
	ReleaseStatus string `json:"releaseStatus"`
}
