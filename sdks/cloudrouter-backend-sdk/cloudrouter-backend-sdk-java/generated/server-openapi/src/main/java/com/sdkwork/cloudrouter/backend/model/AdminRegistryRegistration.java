package com.sdkwork.cloudrouter.backend.model;


public class AdminRegistryRegistration {
    private String endpoint;
    private Integer expiresAtMs;
    private String instanceId;
    private String leaseId;

    public String getEndpoint() {
        return this.endpoint;
    }

    public void setEndpoint(String endpoint) {
        this.endpoint = endpoint;
    }

    public Integer getExpiresAtMs() {
        return this.expiresAtMs;
    }

    public void setExpiresAtMs(Integer expiresAtMs) {
        this.expiresAtMs = expiresAtMs;
    }

    public String getInstanceId() {
        return this.instanceId;
    }

    public void setInstanceId(String instanceId) {
        this.instanceId = instanceId;
    }

    public String getLeaseId() {
        return this.leaseId;
    }

    public void setLeaseId(String leaseId) {
        this.leaseId = leaseId;
    }
}
