package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class CreateUpstreamSupplierRequest {
    private String adapterCode;
    private String defaultBaseUrl;
    private String defaultVendorCode;
    private String description;
    private String displayName;
    private String docsUrl;
    private Integer environment;
    private List<UpstreamSupplierModelListEntry> modelBlacklist;
    private List<UpstreamSupplierModelListEntry> modelWhitelist;
    private List<LlmProtocolConfig> protocols;
    private String regionCode;
    private Integer sortOrder;
    private Integer status;
    private String supplierCode;
    private String supplierName;
    private String supplierType;
    private String websiteUrl;

    public String getAdapterCode() {
        return this.adapterCode;
    }

    public void setAdapterCode(String adapterCode) {
        this.adapterCode = adapterCode;
    }

    public String getDefaultBaseUrl() {
        return this.defaultBaseUrl;
    }

    public void setDefaultBaseUrl(String defaultBaseUrl) {
        this.defaultBaseUrl = defaultBaseUrl;
    }

    public String getDefaultVendorCode() {
        return this.defaultVendorCode;
    }

    public void setDefaultVendorCode(String defaultVendorCode) {
        this.defaultVendorCode = defaultVendorCode;
    }

    public String getDescription() {
        return this.description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getDisplayName() {
        return this.displayName;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }

    public String getDocsUrl() {
        return this.docsUrl;
    }

    public void setDocsUrl(String docsUrl) {
        this.docsUrl = docsUrl;
    }

    public Integer getEnvironment() {
        return this.environment;
    }

    public void setEnvironment(Integer environment) {
        this.environment = environment;
    }

    public List<UpstreamSupplierModelListEntry> getModelBlacklist() {
        return this.modelBlacklist;
    }

    public void setModelBlacklist(List<UpstreamSupplierModelListEntry> modelBlacklist) {
        this.modelBlacklist = modelBlacklist;
    }

    public List<UpstreamSupplierModelListEntry> getModelWhitelist() {
        return this.modelWhitelist;
    }

    public void setModelWhitelist(List<UpstreamSupplierModelListEntry> modelWhitelist) {
        this.modelWhitelist = modelWhitelist;
    }

    public List<LlmProtocolConfig> getProtocols() {
        return this.protocols;
    }

    public void setProtocols(List<LlmProtocolConfig> protocols) {
        this.protocols = protocols;
    }

    public String getRegionCode() {
        return this.regionCode;
    }

    public void setRegionCode(String regionCode) {
        this.regionCode = regionCode;
    }

    public Integer getSortOrder() {
        return this.sortOrder;
    }

    public void setSortOrder(Integer sortOrder) {
        this.sortOrder = sortOrder;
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

    public String getSupplierName() {
        return this.supplierName;
    }

    public void setSupplierName(String supplierName) {
        this.supplierName = supplierName;
    }

    public String getSupplierType() {
        return this.supplierType;
    }

    public void setSupplierType(String supplierType) {
        this.supplierType = supplierType;
    }

    public String getWebsiteUrl() {
        return this.websiteUrl;
    }

    public void setWebsiteUrl(String websiteUrl) {
        this.websiteUrl = websiteUrl;
    }
}
