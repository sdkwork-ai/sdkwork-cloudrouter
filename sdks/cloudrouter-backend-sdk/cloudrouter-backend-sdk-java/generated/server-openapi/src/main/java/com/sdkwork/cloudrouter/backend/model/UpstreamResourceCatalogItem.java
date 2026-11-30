package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamResourceCatalogItem {
    private String apiEndpointCode;
    private List<String> capabilities;
    private String capability;
    private String displayName;
    private String modalityCode;
    private String resourceCode;
    private String resourceType;
    private String sortOrder;
    private String vendorCode;

    public String getApiEndpointCode() {
        return this.apiEndpointCode;
    }

    public void setApiEndpointCode(String apiEndpointCode) {
        this.apiEndpointCode = apiEndpointCode;
    }

    public List<String> getCapabilities() {
        return this.capabilities;
    }

    public void setCapabilities(List<String> capabilities) {
        this.capabilities = capabilities;
    }

    public String getCapability() {
        return this.capability;
    }

    public void setCapability(String capability) {
        this.capability = capability;
    }

    public String getDisplayName() {
        return this.displayName;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }

    public String getModalityCode() {
        return this.modalityCode;
    }

    public void setModalityCode(String modalityCode) {
        this.modalityCode = modalityCode;
    }

    public String getResourceCode() {
        return this.resourceCode;
    }

    public void setResourceCode(String resourceCode) {
        this.resourceCode = resourceCode;
    }

    public String getResourceType() {
        return this.resourceType;
    }

    public void setResourceType(String resourceType) {
        this.resourceType = resourceType;
    }

    public String getSortOrder() {
        return this.sortOrder;
    }

    public void setSortOrder(String sortOrder) {
        this.sortOrder = sortOrder;
    }

    public String getVendorCode() {
        return this.vendorCode;
    }

    public void setVendorCode(String vendorCode) {
        this.vendorCode = vendorCode;
    }
}
