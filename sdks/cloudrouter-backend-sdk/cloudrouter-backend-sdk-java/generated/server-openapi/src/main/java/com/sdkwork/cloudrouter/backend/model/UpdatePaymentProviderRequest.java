package com.sdkwork.cloudrouter.backend.model;

import java.util.Map;

public class UpdatePaymentProviderRequest {
    private String displayName;
    private Map<String, String> displayNameI18n;
    private String reason;
    private String sortOrder;
    private String status;

    public String getDisplayName() {
        return this.displayName;
    }

    public void setDisplayName(String displayName) {
        this.displayName = displayName;
    }

    public Map<String, String> getDisplayNameI18n() {
        return this.displayNameI18n;
    }

    public void setDisplayNameI18n(Map<String, String> displayNameI18n) {
        this.displayNameI18n = displayNameI18n;
    }

    public String getReason() {
        return this.reason;
    }

    public void setReason(String reason) {
        this.reason = reason;
    }

    public String getSortOrder() {
        return this.sortOrder;
    }

    public void setSortOrder(String sortOrder) {
        this.sortOrder = sortOrder;
    }

    public String getStatus() {
        return this.status;
    }

    public void setStatus(String status) {
        this.status = status;
    }
}
