package types

// Upstream account group tag schema exposed by Cloud Router.
type UpstreamAccountGroupTag struct {
	ColorToken string `json:"colorToken"`
	Id string `json:"id"`
	LabelI18n string `json:"labelI18n"`
	SortOrder int `json:"sortOrder"`
	Status int `json:"status"`
	System bool `json:"system"`
	TagCode string `json:"tagCode"`
	UpdatedAt string `json:"updatedAt"`
	Uuid string `json:"uuid"`
	Version string `json:"version"`
}
