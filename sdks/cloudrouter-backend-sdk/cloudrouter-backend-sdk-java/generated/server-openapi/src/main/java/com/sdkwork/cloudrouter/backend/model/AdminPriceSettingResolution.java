package com.sdkwork.cloudrouter.backend.model;


public class AdminPriceSettingResolution {
    private String currencyCode;
    private AdminOfficialRateAnchor official;
    private String pricingPlanCode;
    private String pricingPlanId;
    private String regionCode;
    private Boolean regionFallback;
    private String resolvedUnitPrice;
    private AdminPricingRule rule;
    private String source;

    public String getCurrencyCode() {
        return this.currencyCode;
    }

    public void setCurrencyCode(String currencyCode) {
        this.currencyCode = currencyCode;
    }

    public AdminOfficialRateAnchor getOfficial() {
        return this.official;
    }

    public void setOfficial(AdminOfficialRateAnchor official) {
        this.official = official;
    }

    public String getPricingPlanCode() {
        return this.pricingPlanCode;
    }

    public void setPricingPlanCode(String pricingPlanCode) {
        this.pricingPlanCode = pricingPlanCode;
    }

    public String getPricingPlanId() {
        return this.pricingPlanId;
    }

    public void setPricingPlanId(String pricingPlanId) {
        this.pricingPlanId = pricingPlanId;
    }

    public String getRegionCode() {
        return this.regionCode;
    }

    public void setRegionCode(String regionCode) {
        this.regionCode = regionCode;
    }

    public Boolean getRegionFallback() {
        return this.regionFallback;
    }

    public void setRegionFallback(Boolean regionFallback) {
        this.regionFallback = regionFallback;
    }

    public String getResolvedUnitPrice() {
        return this.resolvedUnitPrice;
    }

    public void setResolvedUnitPrice(String resolvedUnitPrice) {
        this.resolvedUnitPrice = resolvedUnitPrice;
    }

    public AdminPricingRule getRule() {
        return this.rule;
    }

    public void setRule(AdminPricingRule rule) {
        this.rule = rule;
    }

    public String getSource() {
        return this.source;
    }

    public void setSource(String source) {
        this.source = source;
    }
}
