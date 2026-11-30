package com.sdkwork.cloudrouter.backend.model;


public class OfficialPricingRateCondition {
    private String dimensionCode;
    private String operatorCode;
    private String value;

    public String getDimensionCode() {
        return this.dimensionCode;
    }

    public void setDimensionCode(String dimensionCode) {
        this.dimensionCode = dimensionCode;
    }

    public String getOperatorCode() {
        return this.operatorCode;
    }

    public void setOperatorCode(String operatorCode) {
        this.operatorCode = operatorCode;
    }

    public String getValue() {
        return this.value;
    }

    public void setValue(String value) {
        this.value = value;
    }
}
