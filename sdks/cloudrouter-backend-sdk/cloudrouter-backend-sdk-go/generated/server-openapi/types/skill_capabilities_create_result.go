package types

// Skill capabilities create result schema exposed by Cloud Router.
type SkillCapabilitiesCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
