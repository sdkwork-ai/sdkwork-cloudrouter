package types

// Skill capabilities update result schema exposed by Cloud Router.
type SkillCapabilitiesUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
