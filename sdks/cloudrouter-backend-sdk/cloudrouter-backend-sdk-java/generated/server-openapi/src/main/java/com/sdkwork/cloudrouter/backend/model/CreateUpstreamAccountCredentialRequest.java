package com.sdkwork.cloudrouter.backend.model;


public class CreateUpstreamAccountCredentialRequest {
    private String credentialName;
    private String expiresAt;
    private Integer priority;
    private String secret;

    public String getCredentialName() {
        return this.credentialName;
    }

    public void setCredentialName(String credentialName) {
        this.credentialName = credentialName;
    }

    public String getExpiresAt() {
        return this.expiresAt;
    }

    public void setExpiresAt(String expiresAt) {
        this.expiresAt = expiresAt;
    }

    public Integer getPriority() {
        return this.priority;
    }

    public void setPriority(Integer priority) {
        this.priority = priority;
    }

    public String getSecret() {
        return this.secret;
    }

    public void setSecret(String secret) {
        this.secret = secret;
    }
}
