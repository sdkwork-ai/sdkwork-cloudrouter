package types

// Skill packages update result schema exposed by Cloud Router.
type SkillPackagesUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
