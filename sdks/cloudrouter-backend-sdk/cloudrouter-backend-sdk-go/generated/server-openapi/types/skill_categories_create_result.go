package types

// Skill categories create result schema exposed by Cloud Router.
type SkillCategoriesCreateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
