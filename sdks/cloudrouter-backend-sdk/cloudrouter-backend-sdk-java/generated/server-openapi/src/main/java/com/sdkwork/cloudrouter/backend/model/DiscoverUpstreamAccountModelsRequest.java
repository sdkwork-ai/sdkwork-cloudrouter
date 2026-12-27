package com.sdkwork.cloudrouter.backend.model;


public class DiscoverUpstreamAccountModelsRequest {
    private String accountId;
    private String apiKey;
    private String authMethodCode;
    private String baseUrl;
    private String supplierId;
    private Integer timeoutMs;

    public String getAccountId() {
        return this.accountId;
    }

    public void setAccountId(String accountId) {
        this.accountId = accountId;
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

    public String getBaseUrl() {
        return this.baseUrl;
    }

    public void setBaseUrl(String baseUrl) {
        this.baseUrl = baseUrl;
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
}
