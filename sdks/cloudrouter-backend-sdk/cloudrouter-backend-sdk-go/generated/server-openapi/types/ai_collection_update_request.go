package types

// Ai collection update request schema exposed by Cloud Router.
type AiCollectionUpdateRequest struct {
	CategoryId string `json:"categoryId"`
	CoverRef string `json:"coverRef"`
	Description string `json:"description"`
	Featured bool `json:"featured"`
	IconRef string `json:"iconRef"`
	Name string `json:"name"`
	ScreenshotRefs []string `json:"screenshotRefs"`
	SortOrder int `json:"sortOrder"`
	Status string `json:"status"`
	Summary string `json:"summary"`
	Tags []string `json:"tags"`
	Visibility string `json:"visibility"`
}
