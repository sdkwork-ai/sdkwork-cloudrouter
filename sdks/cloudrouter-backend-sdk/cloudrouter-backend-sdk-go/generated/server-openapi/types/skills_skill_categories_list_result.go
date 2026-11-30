package types

// Skills skill categories list result schema exposed by Cloud Router.
type SkillsSkillCategoriesListResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
