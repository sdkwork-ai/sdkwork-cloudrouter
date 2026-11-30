package com.sdkwork.cloudrouter.backend.model;


public class AdminStorageQuotaCreateRequest {
    private String enforcement;
    private String quotaLimitBytes;
    private String scopeId;
    private String scopeType;
    private String singleFileLimitBytes;

    public String getEnforcement() {
        return this.enforcement;
    }

    public void setEnforcement(String enforcement) {
        this.enforcement = enforcement;
    }

    public String getQuotaLimitBytes() {
        return this.quotaLimitBytes;
    }

    public void setQuotaLimitBytes(String quotaLimitBytes) {
        this.quotaLimitBytes = quotaLimitBytes;
    }

    public String getScopeId() {
        return this.scopeId;
    }

    public void setScopeId(String scopeId) {
        this.scopeId = scopeId;
    }

    public String getScopeType() {
        return this.scopeType;
    }

    public void setScopeType(String scopeType) {
        this.scopeType = scopeType;
    }

    public String getSingleFileLimitBytes() {
        return this.singleFileLimitBytes;
    }

    public void setSingleFileLimitBytes(String singleFileLimitBytes) {
        this.singleFileLimitBytes = singleFileLimitBytes;
    }
}
