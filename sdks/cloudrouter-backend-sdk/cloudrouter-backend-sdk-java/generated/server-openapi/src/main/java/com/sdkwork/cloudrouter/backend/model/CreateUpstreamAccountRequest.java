package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class CreateUpstreamAccountRequest {
    private String accountCode;
    private String accountName;
    private String accountType;
    private String apiKey;
    private String authMethodCode;
    private String contractCostMultiplier;
    private String defaultBaseUrl;
    private Integer environment;
    private String externalAccountId;
    private List<CreateUpstreamAccountMembershipInput> memberships;
    private Boolean mockEnabled;
    private String preferredEndpointId;
    private List<LlmProtocolConfig> protocols;
    private String quotaLimit;
    private String regionCode;
    private String rpmLimit;
    private Integer status;
    private String supplierId;
    private Integer timeoutMs;
    private String upstreamBalanceCurrency;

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

    public String getApiKey() {
        return this.apiKey;
    }

    public void setApiKey(String apiKey) {
        this.apiKey = apiKey;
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

    public List<CreateUpstreamAccountMembershipInput> getMemberships() {
        return this.memberships;
    }

    public void setMemberships(List<CreateUpstreamAccountMembershipInput> memberships) {
        this.memberships = memberships;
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

    public String getUpstreamBalanceCurrency() {
        return this.upstreamBalanceCurrency;
    }

    public void setUpstreamBalanceCurrency(String upstreamBalanceCurrency) {
        this.upstreamBalanceCurrency = upstreamBalanceCurrency;
    }
}
