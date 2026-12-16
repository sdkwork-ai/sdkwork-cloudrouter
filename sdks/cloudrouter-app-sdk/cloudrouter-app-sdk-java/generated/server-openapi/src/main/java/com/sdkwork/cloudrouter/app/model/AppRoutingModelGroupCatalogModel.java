package com.sdkwork.cloudrouter.app.model;

import java.util.List;

public class AppRoutingModelGroupCatalogModel {
    private String catalogKey;
    private List<String> defaultGroupCodes;
    private String defaultSource;
    private String displayName;
    private List<AppRoutingModelGroupOption> groups;
    private List<String> modalities;
    private String model;
    private String vendorCode;

    public String getCatalogKey() {
        return this.catalogKey;
    }

    public void setCatalogKey(String catalogKey) {
        this.catalogKey = catalogKey;
    }

    public List<String> getDefaultGroupCodes() {
        return this.defaultGroupCodes;
    }

    public void setDefaultGroupCodes(List<String> defaultGroupCodes) {
        this.defaultGroupCodes = defaultGroupCodes;
    }

    public String getDefaultSource() {
        return this.defaultSource;
    }

    public void setDefaultSource(String defaultSource) {
        this.defaultSource = defaultSource;
    }

    public String getDisplayName() {
        return this.displayName;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }

    public List<AppRoutingModelGroupOption> getGroups() {
        return this.groups;
    }

    public void setGroups(List<AppRoutingModelGroupOption> groups) {
        this.groups = groups;
    }

    public List<String> getModalities() {
        return this.modalities;
    }

    public void setModalities(List<String> modalities) {
        this.modalities = modalities;
    }

    public String getModel() {
        return this.model;
    }

    public void setModel(String model) {
        this.model = model;
    }

    public String getVendorCode() {
        return this.vendorCode;
    }

    public void setVendorCode(String vendorCode) {
        this.vendorCode = vendorCode;
    }
}
