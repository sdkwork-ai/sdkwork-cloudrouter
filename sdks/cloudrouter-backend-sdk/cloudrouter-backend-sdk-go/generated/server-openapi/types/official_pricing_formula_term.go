package types

// Official pricing formula term schema exposed by Cloud Router.
type OfficialPricingFormulaTerm struct {
	Coefficient string `json:"coefficient"`
	DimensionCode string `json:"dimensionCode"`
	TermCode string `json:"termCode"`
}
