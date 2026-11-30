package com.sdkwork.cloudrouter.backend.model;


public class OfficialPricingFormulaTerm {
    private String coefficient;
    private String dimensionCode;
    private String termCode;

    public String getCoefficient() {
        return this.coefficient;
    }

    public void setCoefficient(String coefficient) {
        this.coefficient = coefficient;
    }

    public String getDimensionCode() {
        return this.dimensionCode;
    }

    public void setDimensionCode(String dimensionCode) {
        this.dimensionCode = dimensionCode;
    }

    public String getTermCode() {
        return this.termCode;
    }

    public void setTermCode(String termCode) {
        this.termCode = termCode;
    }
}
