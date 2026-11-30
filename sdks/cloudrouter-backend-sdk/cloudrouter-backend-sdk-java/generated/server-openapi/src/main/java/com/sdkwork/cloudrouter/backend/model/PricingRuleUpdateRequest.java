package com.sdkwork.cloudrouter.backend.model;

import java.util.List;
import java.util.Map;

public class PricingRuleUpdateRequest {
    private String catalogKey;
    private List<Map<String, Object>> conditions;
    private String effectiveFrom;
    private String effectiveTo;
    private String formulaMode;
    private String markupAmount;
    private String meterCode;
    private String multiplier;
    private String operationCode;
    private String pricingPlanId;
    private Integer priority;
    private String productCode;
    private String providerCode;
    private String regionCode;
    private String ruleCode;
    private Map<String, Object> schedule;
    private String status;
    private String unitPriceOverride;

    public String getCatalogKey() {
        return this.catalogKey;
    }

    public void setCatalogKey(String catalogKey) {
        this.catalogKey = catalogKey;
    }

    public List<Map<String, Object>> getConditions() {
        return this.conditions;
    }

    public void setConditions(List<Map<String, Object>> conditions) {
        this.conditions = conditions;
    }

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

    public String getMeterCode() {
        return this.meterCode;
    }

    public void setMeterCode(String meterCode) {
        this.meterCode = meterCode;
    }

    public String getMultiplier() {
        return this.multiplier;
    }

    public void setMultiplier(String multiplier) {
        this.multiplier = multiplier;
    }

    public String getOperationCode() {
        return this.operationCode;
    }

    public void setOperationCode(String operationCode) {
        this.operationCode = operationCode;
    }

    public String getPricingPlanId() {
        return this.pricingPlanId;
    }

    public void setPricingPlanId(String pricingPlanId) {
        this.pricingPlanId = pricingPlanId;
    }

    public Integer getPriority() {
        return this.priority;
    }

    public void setPriority(Integer priority) {
        this.priority = priority;
    }

    public String getProductCode() {
        return this.productCode;
    }

    public void setProductCode(String productCode) {
        this.productCode = productCode;
    }

    public String getProviderCode() {
        return this.providerCode;
    }

    public void setProviderCode(String providerCode) {
        this.providerCode = providerCode;
    }

    public String getRegionCode() {
        return this.regionCode;
    }

    public void setRegionCode(String regionCode) {
        this.regionCode = regionCode;
    }

    public String getRuleCode() {
        return this.ruleCode;
    }

    public void setRuleCode(String ruleCode) {
        this.ruleCode = ruleCode;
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
