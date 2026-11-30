package types

// Skill packages create result schema exposed by Cloud Router.
type SkillPackagesCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
