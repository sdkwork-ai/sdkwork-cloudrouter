package com.sdkwork.cloudrouter.backend.model;

import java.util.List;
import java.util.Map;

public class OfficialPricingRate {
    private String apiFormat;
    private String billability;
    private String calculationMode;
    private List<String> capabilities;
    private String catalogKey;
    private String chargeTiming;
    private List<OfficialPricingRateCondition> conditions;
    private String contextTokens;
    private String currencyCode;
    private String effectiveFrom;
    private String effectiveTo;
    private String endpointCode;
    private OfficialPricingFormula formula;
    private List<String> groupCodes;
    private List<String> inputModalities;
    private String maxInputTokens;
    private String maxOutputTokens;
    private String meterCode;
    private String meterDisplayName;
    private String minimumQuantity;
    private String operationCode;
    private String operationDisplayName;
    private String operationKind;
    private List<String> outputModalities;
    private String priceBookCode;
    private String priceBookVersion;
    private Integer priority;
    private String productCode;
    private String productDisplayName;
    private String productKind;
    private String providerCode;
    private String quantityAggregation;
    private String quantityKind;
    private String quantityStep;
    private String rateCode;
    private String rateHash;
    private String rateVariant;
    private String regionCode;
    private String resourceCode;
    private String resourceType;
    private Map<String, Object> schedule;
    private String sourceObservedAt;
    private String sourceUrl;
    private Boolean supportsJsonSchema;
    private Boolean supportsStreaming;
    private Boolean supportsTools;
    private List<OfficialPricingRateTier> tiers;
    private String unitCode;
    private String unitPrice;
    private String unitSize;
    private List<String> usageScopes;
    private String vendorCode;

    public String getApiFormat() {
        return this.apiFormat;
    }

    public void setApiFormat(String apiFormat) {
        this.apiFormat = apiFormat;
    }

    public String getBillability() {
        return this.billability;
    }

    public void setBillability(String billability) {
        this.billability = billability;
    }

    public String getCalculationMode() {
        return this.calculationMode;
    }

    public void setCalculationMode(String calculationMode) {
        this.calculationMode = calculationMode;
    }

    public List<String> getCapabilities() {
        return this.capabilities;
    }

    public void setCapabilities(List<String> capabilities) {
        this.capabilities = capabilities;
    }

    public String getCatalogKey() {
        return this.catalogKey;
    }

    public void setCatalogKey(String catalogKey) {
        this.catalogKey = catalogKey;
    }

    public String getChargeTiming() {
        return this.chargeTiming;
    }

    public void setChargeTiming(String chargeTiming) {
        this.chargeTiming = chargeTiming;
    }

    public List<OfficialPricingRateCondition> getConditions() {
        return this.conditions;
    }

    public void setConditions(List<OfficialPricingRateCondition> conditions) {
        this.conditions = conditions;
    }

    public String getContextTokens() {
        return this.contextTokens;
    }

    public void setContextTokens(String contextTokens) {
        this.contextTokens = contextTokens;
    }

    public String getCurrencyCode() {
        return this.currencyCode;
    }

    public void setCurrencyCode(String currencyCode) {
        this.currencyCode = currencyCode;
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

    public String getEndpointCode() {
        return this.endpointCode;
    }

    public void setEndpointCode(String endpointCode) {
        this.endpointCode = endpointCode;
    }

    public OfficialPricingFormula getFormula() {
        return this.formula;
    }

    public void setFormula(OfficialPricingFormula formula) {
        this.formula = formula;
    }

    public List<String> getGroupCodes() {
        return this.groupCodes;
    }

    public void setGroupCodes(List<String> groupCodes) {
        this.groupCodes = groupCodes;
    }

    public List<String> getInputModalities() {
        return this.inputModalities;
    }

    public void setInputModalities(List<String> inputModalities) {
        this.inputModalities = inputModalities;
    }

    public String getMaxInputTokens() {
        return this.maxInputTokens;
    }

    public void setMaxInputTokens(String maxInputTokens) {
        this.maxInputTokens = maxInputTokens;
    }

    public String getMaxOutputTokens() {
        return this.maxOutputTokens;
    }

    public void setMaxOutputTokens(String maxOutputTokens) {
        this.maxOutputTokens = maxOutputTokens;
    }

    public String getMeterCode() {
        return this.meterCode;
    }

    public void setMeterCode(String meterCode) {
        this.meterCode = meterCode;
    }

    public String getMeterDisplayName() {
        return this.meterDisplayName;
    }

    public void setMeterDisplayName(String meterDisplayName) {
        this.meterDisplayName = meterDisplayName;
    }

    public String getMinimumQuantity() {
        return this.minimumQuantity;
    }

    public void setMinimumQuantity(String minimumQuantity) {
        this.minimumQuantity = minimumQuantity;
    }

    public String getOperationCode() {
        return this.operationCode;
    }

    public void setOperationCode(String operationCode) {
        this.operationCode = operationCode;
    }

    public String getOperationDisplayName() {
        return this.operationDisplayName;
    }

    public void setOperationDisplayName(String operationDisplayName) {
        this.operationDisplayName = operationDisplayName;
    }

    public String getOperationKind() {
        return this.operationKind;
    }

    public void setOperationKind(String operationKind) {
        this.operationKind = operationKind;
    }

    public List<String> getOutputModalities() {
        return this.outputModalities;
    }

    public void setOutputModalities(List<String> outputModalities) {
        this.outputModalities = outputModalities;
    }

    public String getPriceBookCode() {
        return this.priceBookCode;
    }

    public void setPriceBookCode(String priceBookCode) {
        this.priceBookCode = priceBookCode;
    }

    public String getPriceBookVersion() {
        return this.priceBookVersion;
    }

    public void setPriceBookVersion(String priceBookVersion) {
        this.priceBookVersion = priceBookVersion;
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

    public String getProductDisplayName() {
        return this.productDisplayName;
    }

    public void setProductDisplayName(String productDisplayName) {
        this.productDisplayName = productDisplayName;
    }

    public String getProductKind() {
        return this.productKind;
    }

    public void setProductKind(String productKind) {
        this.productKind = productKind;
    }

    public String getProviderCode() {
        return this.providerCode;
    }

    public void setProviderCode(String providerCode) {
        this.providerCode = providerCode;
    }

    public String getQuantityAggregation() {
        return this.quantityAggregation;
    }

    public void setQuantityAggregation(String quantityAggregation) {
        this.quantityAggregation = quantityAggregation;
    }

    public String getQuantityKind() {
        return this.quantityKind;
    }

    public void setQuantityKind(String quantityKind) {
        this.quantityKind = quantityKind;
    }

    public String getQuantityStep() {
        return this.quantityStep;
    }

    public void setQuantityStep(String quantityStep) {
        this.quantityStep = quantityStep;
    }

    public String getRateCode() {
        return this.rateCode;
    }

    public void setRateCode(String rateCode) {
        this.rateCode = rateCode;
    }

    public String getRateHash() {
        return this.rateHash;
    }

    public void setRateHash(String rateHash) {
        this.rateHash = rateHash;
    }

    public String getRateVariant() {
        return this.rateVariant;
    }

    public void setRateVariant(String rateVariant) {
        this.rateVariant = rateVariant;
    }

    public String getRegionCode() {
        return this.regionCode;
    }

    public void setRegionCode(String regionCode) {
        this.regionCode = regionCode;
    }

    public String getResourceCode() {
        return this.resourceCode;
    }

    public void setResourceCode(String resourceCode) {
        this.resourceCode = resourceCode;
    }

    public String getResourceType() {
        return this.resourceType;
    }

    public void setResourceType(String resourceType) {
        this.resourceType = resourceType;
    }

    public Map<String, Object> getSchedule() {
        return this.schedule;
    }

    public void setSchedule(Map<String, Object> schedule) {
        this.schedule = schedule;
    }

    public String getSourceObservedAt() {
        return this.sourceObservedAt;
    }

    public void setSourceObservedAt(String sourceObservedAt) {
        this.sourceObservedAt = sourceObservedAt;
    }

    public String getSourceUrl() {
        return this.sourceUrl;
    }

    public void setSourceUrl(String sourceUrl) {
        this.sourceUrl = sourceUrl;
    }

    public Boolean getSupportsJsonSchema() {
        return this.supportsJsonSchema;
    }

    public void setSupportsJsonSchema(Boolean supportsJsonSchema) {
        this.supportsJsonSchema = supportsJsonSchema;
    }

    public Boolean getSupportsStreaming() {
        return this.supportsStreaming;
    }

    public void setSupportsStreaming(Boolean supportsStreaming) {
        this.supportsStreaming = supportsStreaming;
    }

    public Boolean getSupportsTools() {
        return this.supportsTools;
    }

    public void setSupportsTools(Boolean supportsTools) {
        this.supportsTools = supportsTools;
    }

    public List<OfficialPricingRateTier> getTiers() {
        return this.tiers;
    }

    public void setTiers(List<OfficialPricingRateTier> tiers) {
        this.tiers = tiers;
    }

    public String getUnitCode() {
        return this.unitCode;
    }

    public void setUnitCode(String unitCode) {
        this.unitCode = unitCode;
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

    public List<String> getUsageScopes() {
        return this.usageScopes;
    }

    public void setUsageScopes(List<String> usageScopes) {
        this.usageScopes = usageScopes;
    }

    public String getVendorCode() {
        return this.vendorCode;
    }

    public void setVendorCode(String vendorCode) {
        this.vendorCode = vendorCode;
    }
}
