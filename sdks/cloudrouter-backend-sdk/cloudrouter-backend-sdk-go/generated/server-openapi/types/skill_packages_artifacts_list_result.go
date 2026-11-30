package types

// Skill packages artifacts list result schema exposed by Cloud Router.
type SkillPackagesArtifactsListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
