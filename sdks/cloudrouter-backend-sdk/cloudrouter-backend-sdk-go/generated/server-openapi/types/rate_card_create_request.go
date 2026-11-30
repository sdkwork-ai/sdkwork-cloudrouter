package types

// Rate card create request schema exposed by Cloud Router.
type RateCardCreateRequest struct {
	EffectiveFrom string `json:"effectiveFrom"`
	EffectiveTo string `json:"effectiveTo"`
	PricingPlanId string `json:"pricingPlanId"`
	Priority int `json:"priority"`
	Status string `json:"status"`
	SubjectCode string `json:"subjectCode"`
	SubjectId string `json:"subjectId"`
	SubjectType string `json:"subjectType"`
}
