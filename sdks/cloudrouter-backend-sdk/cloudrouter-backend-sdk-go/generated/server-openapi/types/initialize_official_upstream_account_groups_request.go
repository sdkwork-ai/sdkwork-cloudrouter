package types

// Initialize official upstream account groups request schema exposed by Cloud Router.
type InitializeOfficialUpstreamAccountGroupsRequest struct {
	DryRun bool `json:"dryRun"`
	Locale string `json:"locale"`
}
