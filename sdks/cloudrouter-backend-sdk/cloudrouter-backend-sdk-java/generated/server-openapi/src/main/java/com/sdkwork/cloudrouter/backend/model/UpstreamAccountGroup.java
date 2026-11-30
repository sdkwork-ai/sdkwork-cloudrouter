package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamAccountGroup {
    private String costMultiplier;
    private String description;
    private Integer environment;
    private String fallbackMode;
    private String groupCode;
    private String groupName;
    private String groupNameI18n;
    private String groupType;
    private String id;
    private Boolean isDefault;
    private List<String> modalities;
    private List<UpstreamAccountGroupModelListEntry> modelBlacklist;
    private List<UpstreamAccountGroupModelListEntry> modelWhitelist;
    private Integer priority;
    private String routingStrategy;
    private String saleMultiplier;
    private Integer status;
    private List<String> tags;
    private String updatedAt;
    private String uuid;
    private String vendorCode;
    private String version;

    public String getCostMultiplier() {
        return this.costMultiplier;
    }

    public void setCostMultiplier(String costMultiplier) {
        this.costMultiplier = costMultiplier;
    }

    public String getDescription() {
        return this.description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public Integer getEnvironment() {
        return this.environment;
    }

    public void setEnvironment(Integer environment) {
        this.environment = environment;
    }

    public String getFallbackMode() {
        return this.fallbackMode;
    }

    public void setFallbackMode(String fallbackMode) {
        this.fallbackMode = fallbackMode;
    }

    public String getGroupCode() {
        return this.groupCode;
    }

    public void setGroupCode(String groupCode) {
        this.groupCode = groupCode;
    }

    public String getGroupName() {
        return this.groupName;
    }

    public void setGroupName(String groupName) {
        this.groupName = groupName;
    }

    public String getGroupNameI18n() {
        return this.groupNameI18n;
    }

    public void setGroupNameI18n(String groupNameI18n) {
        this.groupNameI18n = groupNameI18n;
    }

    public String getGroupType() {
        return this.groupType;
    }

    public void setGroupType(String groupType) {
        this.groupType = groupType;
    }

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public Boolean getIsDefault() {
        return this.isDefault;
    }

    public void setIsDefault(Boolean isDefault) {
        this.isDefault = isDefault;
    }

    public List<String> getModalities() {
        return this.modalities;
    }

    public void setModalities(List<String> modalities) {
        this.modalities = modalities;
    }

    public List<UpstreamAccountGroupModelListEntry> getModelBlacklist() {
        return this.modelBlacklist;
    }

    public void setModelBlacklist(List<UpstreamAccountGroupModelListEntry> modelBlacklist) {
        this.modelBlacklist = modelBlacklist;
    }

    public List<UpstreamAccountGroupModelListEntry> getModelWhitelist() {
        return this.modelWhitelist;
    }

    public void setModelWhitelist(List<UpstreamAccountGroupModelListEntry> modelWhitelist) {
        this.modelWhitelist = modelWhitelist;
    }

    public Integer getPriority() {
        return this.priority;
    }

    public void setPriority(Integer priority) {
        this.priority = priority;
    }

    public String getRoutingStrategy() {
        return this.routingStrategy;
    }

    public void setRoutingStrategy(String routingStrategy) {
        this.routingStrategy = routingStrategy;
    }

    public String getSaleMultiplier() {
        return this.saleMultiplier;
    }

    public void setSaleMultiplier(String saleMultiplier) {
        this.saleMultiplier = saleMultiplier;
    }

    public Integer getStatus() {
        return this.status;
    }

    public void setStatus(Integer status) {
        this.status = status;
    }

    public List<String> getTags() {
        return this.tags;
    }

    public void setTags(List<String> tags) {
        this.tags = tags;
    }

    public String getUpdatedAt() {
        return this.updatedAt;
    }

    public void setUpdatedAt(String updatedAt) {
        this.updatedAt = updatedAt;
    }

    public String getUuid() {
        return this.uuid;
    }

    public void setUuid(String uuid) {
        this.uuid = uuid;
    }

    public String getVendorCode() {
        return this.vendorCode;
    }

    public void setVendorCode(String vendorCode) {
        this.vendorCode = vendorCode;
    }

    public String getVersion() {
        return this.version;
    }

    public void setVersion(String version) {
        this.version = version;
    }
}
