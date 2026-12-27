package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamAccount {
    private String accountCode;
    private String accountName;
    private String accountType;
    private String authMethodCode;
    private String contractCostMultiplier;
    private String defaultBaseUrl;
    private Integer environment;
    private String externalAccountId;
    private List<String> groupIds;
    private Integer healthStatus;
    private String id;
    private Boolean mockEnabled;
    private String preferredEndpointId;
    private List<LlmProtocolConfig> protocols;
    private String quotaLimit;
    private String quotaUsed;
    private String regionCode;
    private String rpmLimit;
    private Integer status;
    private String supplierCode;
    private String supplierId;
    private Integer timeoutMs;
    private String updatedAt;
    private String upstreamBalanceAmount;
    private String upstreamBalanceCurrency;
    private String uuid;
    private String version;

    public String getAccountCode() {
        return this.accountCode;
    }

    public void setAccountCode(String accountCode) {
        this.accountCode = accountCode;
    }

    public String getAccountName() {
        return this.accountName;
    }

    public void setAccountName(String accountName) {
        this.accountName = accountName;
    }

    public String getAccountType() {
        return this.accountType;
    }

    public void setAccountType(String accountType) {
        this.accountType = accountType;
    }

    public String getAuthMethodCode() {
        return this.authMethodCode;
    }

    public void setAuthMethodCode(String authMethodCode) {
        this.authMethodCode = authMethodCode;
    }

    public String getContractCostMultiplier() {
        return this.contractCostMultiplier;
    }

    public void setContractCostMultiplier(String contractCostMultiplier) {
        this.contractCostMultiplier = contractCostMultiplier;
    }

    public String getDefaultBaseUrl() {
        return this.defaultBaseUrl;
    }

    public void setDefaultBaseUrl(String defaultBaseUrl) {
        this.defaultBaseUrl = defaultBaseUrl;
    }

    public Integer getEnvironment() {
        return this.environment;
    }

    public void setEnvironment(Integer environment) {
        this.environment = environment;
    }

    public String getExternalAccountId() {
        return this.externalAccountId;
    }

    public void setExternalAccountId(String externalAccountId) {
        this.externalAccountId = externalAccountId;
    }

    public List<String> getGroupIds() {
        return this.groupIds;
    }

    public void setGroupIds(List<String> groupIds) {
        this.groupIds = groupIds;
    }

    public Integer getHealthStatus() {
        return this.healthStatus;
    }

    public void setHealthStatus(Integer healthStatus) {
        this.healthStatus = healthStatus;
    }

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public Boolean getMockEnabled() {
        return this.mockEnabled;
    }

    public void setMockEnabled(Boolean mockEnabled) {
        this.mockEnabled = mockEnabled;
    }

    public String getPreferredEndpointId() {
        return this.preferredEndpointId;
    }

    public void setPreferredEndpointId(String preferredEndpointId) {
        this.preferredEndpointId = preferredEndpointId;
    }

    public List<LlmProtocolConfig> getProtocols() {
        return this.protocols;
    }

    public void setProtocols(List<LlmProtocolConfig> protocols) {
        this.protocols = protocols;
    }

    public String getQuotaLimit() {
        return this.quotaLimit;
    }

    public void setQuotaLimit(String quotaLimit) {
        this.quotaLimit = quotaLimit;
    }

    public String getQuotaUsed() {
        return this.quotaUsed;
    }

    public void setQuotaUsed(String quotaUsed) {
        this.quotaUsed = quotaUsed;
    }

    public String getRegionCode() {
        return this.regionCode;
    }

    public void setRegionCode(String regionCode) {
        this.regionCode = regionCode;
    }

    public String getRpmLimit() {
        return this.rpmLimit;
    }

    public void setRpmLimit(String rpmLimit) {
        this.rpmLimit = rpmLimit;
    }

    public Integer getStatus() {
        return this.status;
    }

    public void setStatus(Integer status) {
        this.status = status;
    }

    public String getSupplierCode() {
        return this.supplierCode;
    }

    public void setSupplierCode(String supplierCode) {
        this.supplierCode = supplierCode;
    }

    public String getSupplierId() {
        return this.supplierId;
    }

    public void setSupplierId(String supplierId) {
        this.supplierId = supplierId;
    }

    public Integer getTimeoutMs() {
        return this.timeoutMs;
    }

    public void setTimeoutMs(Integer timeoutMs) {
        this.timeoutMs = timeoutMs;
    }

    public String getUpdatedAt() {
        return this.updatedAt;
    }

    public void setUpdatedAt(String updatedAt) {
        this.updatedAt = updatedAt;
    }

    public String getUpstreamBalanceAmount() {
        return this.upstreamBalanceAmount;
    }

    public void setUpstreamBalanceAmount(String upstreamBalanceAmount) {
        this.upstreamBalanceAmount = upstreamBalanceAmount;
    }

    public String getUpstreamBalanceCurrency() {
        return this.upstreamBalanceCurrency;
    }

    public void setUpstreamBalanceCurrency(String upstreamBalanceCurrency) {
        this.upstreamBalanceCurrency = upstreamBalanceCurrency;
    }

    public String getUuid() {
        return this.uuid;
    }

    public void setUuid(String uuid) {
        this.uuid = uuid;
    }

    public String getVersion() {
        return this.version;
    }

    public void setVersion(String version) {
        this.version = version;
    }
}
