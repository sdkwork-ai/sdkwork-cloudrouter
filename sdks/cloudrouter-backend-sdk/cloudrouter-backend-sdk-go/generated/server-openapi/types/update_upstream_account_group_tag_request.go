package types

// Update upstream account group tag request schema exposed by Cloud Router.
type UpdateUpstreamAccountGroupTagRequest struct {
	ColorToken string `json:"colorToken"`
	LabelI18n map[string]string `json:"labelI18n"`
	SortOrder int `json:"sortOrder"`
	Status int `json:"status"`
	TagCode string `json:"tagCode"`
}
