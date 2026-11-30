package com.sdkwork.cloudrouter.backend.model;

import java.util.Map;

public class PriceSettingUpsertRequest {
    private String effectiveFrom;
    private String effectiveTo;
    private String formulaMode;
    private String markupAmount;
    private String multiplier;
    private String officialRateCode;
    private String pricingPlanId;
    private String priority;
    private String ruleId;
    private Map<String, Object> schedule;
    private String status;
    private String unitPriceOverride;

    public String getEffectiveFrom() {
        return this.effectiveFrom;
    }

    public void setEffectiveFrom(String effectiveFrom) {
        this.effectiveFrom = effectiveFrom;
    }

    public String getEffectiveTo() {
        return this.effectiveTo;
    }

    public void setEffectiveTo(String effectiveTo) {
        this.effectiveTo = effectiveTo;
    }

    public String getFormulaMode() {
        return this.formulaMode;
    }

    public void setFormulaMode(String formulaMode) {
        this.formulaMode = formulaMode;
    }

    public String getMarkupAmount() {
        return this.markupAmount;
    }

    public void setMarkupAmount(String markupAmount) {
        this.markupAmount = markupAmount;
    }

    public String getMultiplier() {
        return this.multiplier;
    }

    public void setMultiplier(String multiplier) {
        this.multiplier = multiplier;
    }

    public String getOfficialRateCode() {
        return this.officialRateCode;
    }

    public void setOfficialRateCode(String officialRateCode) {
        this.officialRateCode = officialRateCode;
    }

    public String getPricingPlanId() {
        return this.pricingPlanId;
    }

    public void setPricingPlanId(String pricingPlanId) {
        this.pricingPlanId = pricingPlanId;
    }

    public String getPriority() {
        return this.priority;
    }

    public void setPriority(String priority) {
        this.priority = priority;
    }

    public String getRuleId() {
        return this.ruleId;
    }

    public void setRuleId(String ruleId) {
        this.ruleId = ruleId;
    }

    public Map<String, Object> getSchedule() {
        return this.schedule;
    }

    public void setSchedule(Map<String, Object> schedule) {
        this.schedule = schedule;
    }

    public String getStatus() {
        return this.status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getUnitPriceOverride() {
        return this.unitPriceOverride;
    }

    public void setUnitPriceOverride(String unitPriceOverride) {
        this.unitPriceOverride = unitPriceOverride;
    }
}
