package types

// Admin rate card schema exposed by Cloud Router.
type AdminRateCard struct {
	CreatedAt string `json:"createdAt"`
	EffectiveFrom string `json:"effectiveFrom"`
	EffectiveTo string `json:"effectiveTo"`
	Id string `json:"id"`
	PlanCode string `json:"planCode"`
	PlanName string `json:"planName"`
	PricingPlanId string `json:"pricingPlanId"`
	Priority int `json:"priority"`
	Status string `json:"status"`
	SubjectCode string `json:"subjectCode"`
	SubjectId string `json:"subjectId"`
	SubjectType string `json:"subjectType"`
	UpdatedAt string `json:"updatedAt"`
}
