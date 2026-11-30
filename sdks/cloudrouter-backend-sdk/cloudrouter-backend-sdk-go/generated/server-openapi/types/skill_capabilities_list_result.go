package types

// Skill capabilities list result schema exposed by Cloud Router.
type SkillCapabilitiesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
