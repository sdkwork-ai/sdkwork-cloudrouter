package types

// Skill categories update result schema exposed by Cloud Router.
type SkillCategoriesUpdateResult struct {
	Code int `json:"code"`
	Data interface{} `json:"data"`
	TraceId string `json:"traceId"`
}
