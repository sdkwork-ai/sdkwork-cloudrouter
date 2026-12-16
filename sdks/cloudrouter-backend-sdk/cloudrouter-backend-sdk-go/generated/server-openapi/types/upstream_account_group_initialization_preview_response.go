package types

// Upstream account group initialization preview response schema exposed by Cloud Router.
type UpstreamAccountGroupInitializationPreviewResponse struct {
	Models []UpstreamAccountGroupModelListEntry `json:"models"`
	Vendors []string `json:"vendors"`
}
