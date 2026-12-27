package types

// Official upstream account groups initialization schema exposed by Cloud Router.
type OfficialUpstreamAccountGroupsInitialization struct {
	Created []OfficialUpstreamAccountGroupPlanItem `json:"created"`
	CreatedCount int `json:"createdCount"`
	DryRun bool `json:"dryRun"`
	Locale string `json:"locale"`
	Planned []OfficialUpstreamAccountGroupPlanItem `json:"planned"`
	Skipped []OfficialUpstreamAccountGroupPlanItem `json:"skipped"`
}
