package com.sdkwork.cloudrouter.backend.model;


public class UpstreamAccountGroupResourcePrice {
    private String accountGroupCodeSnapshot;
    private String accountGroupId;
    private UpstreamAccountGroupBillingSchedule billingSchedule;
    private String catalogKey;
    private String currencyCode;
    private String effectiveFrom;
    private String effectiveTo;
    private String id;
    private String markupAmount;
    private String meterCode;
    private String multiplier;
    private String operationCode;
    private String priceMode;
    private String providerCode;
    private String regionCode;
    private String resourceType;
    private Integer status;
    private String unitPriceOverride;
    private String uuid;

    public String getAccountGroupCodeSnapshot() {
        return this.accountGroupCodeSnapshot;
    }

    public void setAccountGroupCodeSnapshot(String accountGroupCodeSnapshot) {
        this.accountGroupCodeSnapshot = accountGroupCodeSnapshot;
    }

    public String getAccountGroupId() {
        return this.accountGroupId;
    }

    public void setAccountGroupId(String accountGroupId) {
        this.accountGroupId = accountGroupId;
    }

    public UpstreamAccountGroupBillingSchedule getBillingSchedule() {
        return this.billingSchedule;
    }

    public void setBillingSchedule(UpstreamAccountGroupBillingSchedule billingSchedule) {
        this.billingSchedule = billingSchedule;
    }

    public String getCatalogKey() {
        return this.catalogKey;
    }

    public void setCatalogKey(String catalogKey) {
        this.catalogKey = catalogKey;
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

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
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

    public String getPriceMode() {
        return this.priceMode;
    }

    public void setPriceMode(String priceMode) {
        this.priceMode = priceMode;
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

    public String getResourceType() {
        return this.resourceType;
    }

    public void setResourceType(String resourceType) {
        this.resourceType = resourceType;
    }

    public Integer getStatus() {
        return this.status;
    }

    public void setStatus(Integer status) {
        this.status = status;
    }

    public String getUnitPriceOverride() {
        return this.unitPriceOverride;
    }

    public void setUnitPriceOverride(String unitPriceOverride) {
        this.unitPriceOverride = unitPriceOverride;
    }

    public String getUuid() {
        return this.uuid;
    }

    public void setUuid(String uuid) {
        this.uuid = uuid;
    }
}
