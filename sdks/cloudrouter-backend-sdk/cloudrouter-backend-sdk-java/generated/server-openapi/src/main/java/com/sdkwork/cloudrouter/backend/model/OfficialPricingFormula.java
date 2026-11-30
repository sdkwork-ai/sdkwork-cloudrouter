package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class OfficialPricingFormula {
    private String constantUnits;
    private String formulaCode;
    private String formulaVersion;
    private String maximumUnits;
    private String minimumUnits;
    private String quantityCoefficient;
    private List<OfficialPricingFormulaTerm> terms;

    public String getConstantUnits() {
        return this.constantUnits;
    }

    public void setConstantUnits(String constantUnits) {
        this.constantUnits = constantUnits;
    }

    public String getFormulaCode() {
        return this.formulaCode;
    }

    public void setFormulaCode(String formulaCode) {
        this.formulaCode = formulaCode;
    }

    public String getFormulaVersion() {
        return this.formulaVersion;
    }

    public void setFormulaVersion(String formulaVersion) {
        this.formulaVersion = formulaVersion;
    }

    public String getMaximumUnits() {
        return this.maximumUnits;
    }

    public void setMaximumUnits(String maximumUnits) {
        this.maximumUnits = maximumUnits;
    }

    public String getMinimumUnits() {
        return this.minimumUnits;
    }

    public void setMinimumUnits(String minimumUnits) {
        this.minimumUnits = minimumUnits;
    }

    public String getQuantityCoefficient() {
        return this.quantityCoefficient;
    }

    public void setQuantityCoefficient(String quantityCoefficient) {
        this.quantityCoefficient = quantityCoefficient;
    }

    public List<OfficialPricingFormulaTerm> getTerms() {
        return this.terms;
    }

    public void setTerms(List<OfficialPricingFormulaTerm> terms) {
        this.terms = terms;
    }
}
