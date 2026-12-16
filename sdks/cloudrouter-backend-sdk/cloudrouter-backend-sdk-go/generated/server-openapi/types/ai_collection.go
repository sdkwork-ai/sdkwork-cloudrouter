package types

// Ai collection schema exposed by Cloud Router.
type AiCollection struct {
	CapabilityCounts AiCollectionCapabilityCounts `json:"capabilityCounts"`
	CategoryId string `json:"categoryId"`
	CategoryName string `json:"categoryName"`
	CollectionKey string `json:"collectionKey"`
	CollectionKind string `json:"collectionKind"`
	CoverRef string `json:"coverRef"`
	CreatedAt string `json:"createdAt"`
	CreatedBy string `json:"createdBy"`
	Description string `json:"description"`
	Featured bool `json:"featured"`
	IconRef string `json:"iconRef"`
	Id string `json:"id"`
	ItemCount string `json:"itemCount"`
	Items []AiCollectionItem `json:"items"`
	LatestReleaseNo int `json:"latestReleaseNo"`
	Name string `json:"name"`
	OwnerUserId string `json:"ownerUserId"`
	PublishStatus string `json:"publishStatus"`
	PublishedAt string `json:"publishedAt"`
	ScreenshotRefs []string `json:"screenshotRefs"`
	SortOrder int `json:"sortOrder"`
	Status string `json:"status"`
	Summary string `json:"summary"`
	Tags []string `json:"tags"`
	UpdatedAt string `json:"updatedAt"`
	UpdatedBy string `json:"updatedBy"`
	Visibility string `json:"visibility"`
}
