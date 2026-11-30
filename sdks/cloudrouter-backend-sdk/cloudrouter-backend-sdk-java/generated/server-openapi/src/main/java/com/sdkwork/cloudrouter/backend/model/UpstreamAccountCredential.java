package com.sdkwork.cloudrouter.backend.model;


public class UpstreamAccountCredential {
    private String authMethodCode;
    private String credentialName;
    private String credentialVersion;
    private String expiresAt;
    private String id;
    private Boolean isActive;
    private String lastRotatedAt;
    private String lastUsedAt;
    private String lastVerifiedAt;
    private String maskedLabel;
    private Integer priority;
    private Integer status;

    public String getAuthMethodCode() {
        return this.authMethodCode;
    }

    public void setAuthMethodCode(String authMethodCode) {
        this.authMethodCode = authMethodCode;
    }

    public String getCredentialName() {
        return this.credentialName;
    }

    public void setCredentialName(String credentialName) {
        this.credentialName = credentialName;
    }

    public String getCredentialVersion() {
        return this.credentialVersion;
    }

    public void setCredentialVersion(String credentialVersion) {
        this.credentialVersion = credentialVersion;
    }

    public String getExpiresAt() {
        return this.expiresAt;
    }

    public void setExpiresAt(String expiresAt) {
        this.expiresAt = expiresAt;
    }

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public Boolean getIsActive() {
        return this.isActive;
    }

    public void setIsActive(Boolean isActive) {
        this.isActive = isActive;
    }

    public String getLastRotatedAt() {
        return this.lastRotatedAt;
    }

    public void setLastRotatedAt(String lastRotatedAt) {
        this.lastRotatedAt = lastRotatedAt;
    }

    public String getLastUsedAt() {
        return this.lastUsedAt;
    }

    public void setLastUsedAt(String lastUsedAt) {
        this.lastUsedAt = lastUsedAt;
    }

    public String getLastVerifiedAt() {
        return this.lastVerifiedAt;
    }

    public void setLastVerifiedAt(String lastVerifiedAt) {
        this.lastVerifiedAt = lastVerifiedAt;
    }

    public String getMaskedLabel() {
        return this.maskedLabel;
    }

    public void setMaskedLabel(String maskedLabel) {
        this.maskedLabel = maskedLabel;
    }

    public Integer getPriority() {
        return this.priority;
    }

    public void setPriority(Integer priority) {
        this.priority = priority;
    }

    public Integer getStatus() {
        return this.status;
    }

    public void setStatus(Integer status) {
        this.status = status;
    }
}
