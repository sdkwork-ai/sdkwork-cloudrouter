package com.sdkwork.cloudrouter.backend.model;


public class OfficialPricingRateTier {
    private String currencyCode;
    private String flatAmount;
    private String lowerBound;
    private String tierCode;
    private String unitPrice;
    private String unitSize;
    private String upperBound;

    public String getCurrencyCode() {
        return this.currencyCode;
    }

    public void setCurrencyCode(String currencyCode) {
        this.currencyCode = currencyCode;
    }

    public String getFlatAmount() {
        return this.flatAmount;
    }

    public void setFlatAmount(String flatAmount) {
        this.flatAmount = flatAmount;
    }

    public String getLowerBound() {
        return this.lowerBound;
    }

    public void setLowerBound(String lowerBound) {
        this.lowerBound = lowerBound;
    }

    public String getTierCode() {
        return this.tierCode;
    }

    public void setTierCode(String tierCode) {
        this.tierCode = tierCode;
    }

    public String getUnitPrice() {
        return this.unitPrice;
    }

    public void setUnitPrice(String unitPrice) {
        this.unitPrice = unitPrice;
    }

    public String getUnitSize() {
        return this.unitSize;
    }

    public void setUnitSize(String unitSize) {
        this.unitSize = unitSize;
    }

    public String getUpperBound() {
        return this.upperBound;
    }

    public void setUpperBound(String upperBound) {
        this.upperBound = upperBound;
    }
}
