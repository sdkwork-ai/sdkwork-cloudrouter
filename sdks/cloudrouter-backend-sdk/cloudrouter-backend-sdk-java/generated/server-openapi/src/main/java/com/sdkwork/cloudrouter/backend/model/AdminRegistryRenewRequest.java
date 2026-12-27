package com.sdkwork.cloudrouter.backend.model;


public class AdminRegistryRenewRequest {
    private Integer leaseTtlSeconds;

    public Integer getLeaseTtlSeconds() {
        return this.leaseTtlSeconds;
    }

    public void setLeaseTtlSeconds(Integer leaseTtlSeconds) {
        this.leaseTtlSeconds = leaseTtlSeconds;
    }
}
