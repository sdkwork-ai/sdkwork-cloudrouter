package types

// Official pricing formula schema exposed by Cloud Router.
type OfficialPricingFormula struct {
	ConstantUnits string `json:"constantUnits"`
	FormulaCode string `json:"formulaCode"`
	FormulaVersion string `json:"formulaVersion"`
	MaximumUnits string `json:"maximumUnits"`
	MinimumUnits string `json:"minimumUnits"`
	QuantityCoefficient string `json:"quantityCoefficient"`
	Terms []OfficialPricingFormulaTerm `json:"terms"`
}
