package com.sdkwork.cloudrouter.backend.model;

import java.util.Map;

public class AiCollectionItemInput {
    private String capabilityIconRef;
    private String capabilityKey;
    private String capabilityName;
    private String capabilityType;
    private String capabilityVersion;
    private Map<String, String> config;
    private Boolean enabled;
    private Integer sortOrder;

    public String getCapabilityIconRef() {
        return this.capabilityIconRef;
    }

    public void setCapabilityIconRef(String capabilityIconRef) {
        this.capabilityIconRef = capabilityIconRef;
    }

    public String getCapabilityKey() {
        return this.capabilityKey;
    }

    public void setCapabilityKey(String capabilityKey) {
        this.capabilityKey = capabilityKey;
    }

    public String getCapabilityName() {
        return this.capabilityName;
    }

    public void setCapabilityName(String capabilityName) {
        this.capabilityName = capabilityName;
    }

    public String getCapabilityType() {
        return this.capabilityType;
    }

    public void setCapabilityType(String capabilityType) {
        this.capabilityType = capabilityType;
    }

    public String getCapabilityVersion() {
        return this.capabilityVersion;
    }

    public void setCapabilityVersion(String capabilityVersion) {
        this.capabilityVersion = capabilityVersion;
    }

    public Map<String, String> getConfig() {
        return this.config;
    }

    public void setConfig(Map<String, String> config) {
        this.config = config;
    }

    public Boolean getEnabled() {
        return this.enabled;
    }

    public void setEnabled(Boolean enabled) {
        this.enabled = enabled;
    }

    public Integer getSortOrder() {
        return this.sortOrder;
    }

    public void setSortOrder(Integer sortOrder) {
        this.sortOrder = sortOrder;
    }
}
