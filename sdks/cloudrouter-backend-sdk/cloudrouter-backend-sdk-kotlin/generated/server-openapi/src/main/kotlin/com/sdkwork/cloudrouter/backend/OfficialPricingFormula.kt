package com.sdkwork.cloudrouter.backend

data class OfficialPricingFormula(
    val constantUnits: String,
    val formulaCode: String,
    val formulaVersion: String,
    val maximumUnits: String? = null,
    val minimumUnits: String? = null,
    val quantityCoefficient: String,
    val terms: List<OfficialPricingFormulaTerm>
)
