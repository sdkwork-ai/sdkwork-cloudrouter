package com.sdkwork.cloudrouter.backend.model;


public class UpstreamAccountGroupMemberInput {
    private String accountId;
    private String costMultiplierOverride;
    private Boolean enabled;
    private Integer priority;
    private Integer routingWeight;
    private Integer status;

    public String getAccountId() {
        return this.accountId;
    }

    public void setAccountId(String accountId) {
        this.accountId = accountId;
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
