package types

// Skill packages artifacts create result schema exposed by Cloud Router.
type SkillPackagesArtifactsCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
