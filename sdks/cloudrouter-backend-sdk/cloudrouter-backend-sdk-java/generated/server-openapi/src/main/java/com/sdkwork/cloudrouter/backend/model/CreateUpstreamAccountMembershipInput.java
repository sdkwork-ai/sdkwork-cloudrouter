package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class CreateUpstreamAccountMembershipInput {
    private Boolean enabled;
    private String groupId;
    private Integer priority;
    private Integer routingWeight;
    private List<UpstreamAccountGroupModelListEntry> supportedModels;

    public Boolean getEnabled() {
        return this.enabled;
    }

    public void setEnabled(Boolean enabled) {
        this.enabled = enabled;
    }

    public String getGroupId() {
        return this.groupId;
    }

    public void setGroupId(String groupId) {
        this.groupId = groupId;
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

    public List<UpstreamAccountGroupModelListEntry> getSupportedModels() {
        return this.supportedModels;
    }

    public void setSupportedModels(List<UpstreamAccountGroupModelListEntry> supportedModels) {
        this.supportedModels = supportedModels;
    }
}
