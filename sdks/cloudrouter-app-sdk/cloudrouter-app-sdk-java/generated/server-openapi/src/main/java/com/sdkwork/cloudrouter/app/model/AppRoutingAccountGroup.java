package com.sdkwork.cloudrouter.app.model;

import java.util.List;

public class AppRoutingAccountGroup {
    private Boolean authorized;
    private String availableAccountCount;
    private String description;
    private String fallbackMode;
    private String groupCode;
    private String groupName;
    private String id;
    private String memberAccountCount;
    private List<String> modalities;
    private List<String> resourceCodes;
    private List<String> resourceGroupCodes;
    private String routingStrategy;
    private String saleMultiplier;
    private String status;
    private List<AppRoutingSupportedModelEntry> supportedModels;
    private List<String> supportedVendors;
    private List<String> tags;
    private String vendorCode;

    public Boolean getAuthorized() {
        return this.authorized;
    }

    public void setAuthorized(Boolean authorized) {
        this.authorized = authorized;
    }

    public String getAvailableAccountCount() {
        return this.availableAccountCount;
    }

    public void setAvailableAccountCount(String availableAccountCount) {
        this.availableAccountCount = availableAccountCount;
    }

    public String getDescription() {
        return this.description;
    }

    public void setDescription(String description) {
        this.description = description;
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

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getMemberAccountCount() {
        return this.memberAccountCount;
    }

    public void setMemberAccountCount(String memberAccountCount) {
        this.memberAccountCount = memberAccountCount;
    }

    public List<String> getModalities() {
        return this.modalities;
    }

    public void setModalities(List<String> modalities) {
        this.modalities = modalities;
    }

    public List<String> getResourceCodes() {
        return this.resourceCodes;
    }

    public void setResourceCodes(List<String> resourceCodes) {
        this.resourceCodes = resourceCodes;
    }

    public List<String> getResourceGroupCodes() {
        return this.resourceGroupCodes;
    }

    public void setResourceGroupCodes(List<String> resourceGroupCodes) {
        this.resourceGroupCodes = resourceGroupCodes;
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

    public String getStatus() {
        return this.status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public List<AppRoutingSupportedModelEntry> getSupportedModels() {
        return this.supportedModels;
    }

    public void setSupportedModels(List<AppRoutingSupportedModelEntry> supportedModels) {
        this.supportedModels = supportedModels;
    }

    public List<String> getSupportedVendors() {
        return this.supportedVendors;
    }

    public void setSupportedVendors(List<String> supportedVendors) {
        this.supportedVendors = supportedVendors;
    }

    public List<String> getTags() {
        return this.tags;
    }

    public void setTags(List<String> tags) {
        this.tags = tags;
    }

    public String getVendorCode() {
        return this.vendorCode;
    }

    public void setVendorCode(String vendorCode) {
        this.vendorCode = vendorCode;
    }
}
