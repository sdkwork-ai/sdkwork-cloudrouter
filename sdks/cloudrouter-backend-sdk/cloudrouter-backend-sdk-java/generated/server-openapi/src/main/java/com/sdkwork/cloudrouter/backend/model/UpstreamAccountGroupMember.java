package com.sdkwork.cloudrouter.backend.model;


public class UpstreamAccountGroupMember {
    private String accountCode;
    private String accountId;
    private String accountName;
    private String costMultiplierOverride;
    private Boolean enabled;
    private String id;
    private Integer priority;
    private Integer routingWeight;
    private Integer status;

    public String getAccountCode() {
        return this.accountCode;
    }

    public void setAccountCode(String accountCode) {
        this.accountCode = accountCode;
    }

    public String getAccountId() {
        return this.accountId;
    }

    public void setAccountId(String accountId) {
        this.accountId = accountId;
    }

    public String getAccountName() {
        return this.accountName;
    }

    public void setAccountName(String accountName) {
        this.accountName = accountName;
    }

    public String getCostMultiplierOverride() {
        return this.costMultiplierOverride;
    }

    public void setCostMultiplierOverride(String costMultiplierOverride) {
        this.costMultiplierOverride = costMultiplierOverride;
    }

    public Boolean getEnabled() {
        return this.enabled;
    }

    public void setEnabled(Boolean enabled) {
        this.enabled = enabled;
    }

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public Integer getPriority() {
        return this.priority;
    }

    public void setPriority(Integer priority) {
        this.priority = priority;
    }

    public Integer getRoutingWeight() {
        return this.routingWeight;
    }

    public void setRoutingWeight(Integer routingWeight) {
        this.routingWeight = routingWeight;
    }

    public Integer getStatus() {
        return this.status;
    }

    public void setStatus(Integer status) {
        this.status = status;
    }
}
