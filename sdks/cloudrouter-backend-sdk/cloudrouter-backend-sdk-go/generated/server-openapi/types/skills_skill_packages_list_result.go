package types

// Skills skill packages list result schema exposed by Cloud Router.
type SkillsSkillPackagesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
