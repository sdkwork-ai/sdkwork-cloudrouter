package com.sdkwork.cloudrouter.backend.model;


public class UpstreamRouteExplainCandidate {
    private String accountGroupCode;
    private String accountGroupId;
    private String accountId;
    private String apiCode;
    private String catalogKey;
    private String kind;
    private String pricingPlanCode;
    private String providerModel;
    private String regionCode;
    private String requestedModel;
    private String supplierCode;
    private String timeoutMs;

    public String getAccountGroupCode() {
        return this.accountGroupCode;
    }

    public void setAccountGroupCode(String accountGroupCode) {
        this.accountGroupCode = accountGroupCode;
    }

    public String getAccountGroupId() {
        return this.accountGroupId;
    }

    public void setAccountGroupId(String accountGroupId) {
        this.accountGroupId = accountGroupId;
    }

    public String getAccountId() {
        return this.accountId;
    }

    public void setAccountId(String accountId) {
        this.accountId = accountId;
    }

    public String getApiCode() {
        return this.apiCode;
    }

    public void setApiCode(String apiCode) {
        this.apiCode = apiCode;
    }

    public String getCatalogKey() {
        return this.catalogKey;
    }

    public void setCatalogKey(String catalogKey) {
        this.catalogKey = catalogKey;
    }

    public String getKind() {
        return this.kind;
    }

    public void setKind(String kind) {
        this.kind = kind;
    }

    public String getPricingPlanCode() {
        return this.pricingPlanCode;
    }

    public void setPricingPlanCode(String pricingPlanCode) {
        this.pricingPlanCode = pricingPlanCode;
    }

    public String getProviderModel() {
        return this.providerModel;
    }

    public void setProviderModel(String providerModel) {
        this.providerModel = providerModel;
    }

    public String getRegionCode() {
        return this.regionCode;
    }

    public void setRegionCode(String regionCode) {
        this.regionCode = regionCode;
    }

    public String getRequestedModel() {
        return this.requestedModel;
    }

    public void setRequestedModel(String requestedModel) {
        this.requestedModel = requestedModel;
    }

    public String getSupplierCode() {
        return this.supplierCode;
    }

    public void setSupplierCode(String supplierCode) {
        this.supplierCode = supplierCode;
    }

    public String getTimeoutMs() {
        return this.timeoutMs;
    }

    public void setTimeoutMs(String timeoutMs) {
        this.timeoutMs = timeoutMs;
    }
}
