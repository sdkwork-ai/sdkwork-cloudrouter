package com.sdkwork.cloudrouter.app.model;

import java.util.List;

public class AppRoutingApiKey {
    private List<AppRoutingApiKeyAccountGroup> accountGroups;
    private String createdAt;
    private String displayKey;
    private String id;
    private String name;
    private String status;
    private String totalUsage;

    public List<AppRoutingApiKeyAccountGroup> getAccountGroups() {
        return this.accountGroups;
    }

    public void setAccountGroups(List<AppRoutingApiKeyAccountGroup> accountGroups) {
        this.accountGroups = accountGroups;
    }

    public String getCreatedAt() {
        return this.createdAt;
    }

    public void setCreatedAt(String createdAt) {
        this.createdAt = createdAt;
    }

    public String getDisplayKey() {
        return this.displayKey;
    }

    public void setDisplayKey(String displayKey) {
        this.displayKey = displayKey;
    }

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getName() {
        return this.name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getStatus() {
        return this.status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getTotalUsage() {
        return this.totalUsage;
    }

    public void setTotalUsage(String totalUsage) {
        this.totalUsage = totalUsage;
    }
}
