package com.sdkwork.cloudrouter.backend.model;


public class ReactivateUpstreamAccountCredentialRequest {
    private String credentialName;
    private Integer priority;

    public String getCredentialName() {
        return this.credentialName;
    }

    public void setCredentialName(String credentialName) {
        this.credentialName = credentialName;
    }

    public Integer getPriority() {
        return this.priority;
    }

    public void setPriority(Integer priority) {
        this.priority = priority;
    }
}
