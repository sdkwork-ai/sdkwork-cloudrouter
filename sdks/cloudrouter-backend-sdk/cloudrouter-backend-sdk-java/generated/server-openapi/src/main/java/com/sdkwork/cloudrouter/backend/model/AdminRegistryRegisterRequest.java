package com.sdkwork.cloudrouter.backend.model;

import java.util.Map;

public class AdminRegistryRegisterRequest {
    private String endpoint;
    private String instanceId;
    private Integer leaseTtlSeconds;
    private Map<String, String> metadata;
    private Integer priority;
    private String region;
    private String serviceName;
    private String version;
    private Integer weight;
    private String zone;

    public String getEndpoint() {
        return this.endpoint;
    }

    public void setEndpoint(String endpoint) {
        this.endpoint = endpoint;
    }

    public String getInstanceId() {
        return this.instanceId;
    }

    public void setInstanceId(String instanceId) {
        this.instanceId = instanceId;
    }

    public Integer getLeaseTtlSeconds() {
        return this.leaseTtlSeconds;
    }

    public void setLeaseTtlSeconds(Integer leaseTtlSeconds) {
        this.leaseTtlSeconds = leaseTtlSeconds;
    }

    public Map<String, String> getMetadata() {
        return this.metadata;
    }

    public void setMetadata(Map<String, String> metadata) {
        this.metadata = metadata;
    }

    public Integer getPriority() {
        return this.priority;
    }

    public void setPriority(Integer priority) {
        this.priority = priority;
    }

    public String getRegion() {
        return this.region;
    }

    public void setRegion(String region) {
        this.region = region;
    }

    public String getServiceName() {
        return this.serviceName;
    }

    public void setServiceName(String serviceName) {
        this.serviceName = serviceName;
    }

    public String getVersion() {
        return this.version;
    }

    public void setVersion(String version) {
        this.version = version;
    }

    public Integer getWeight() {
        return this.weight;
    }

    public void setWeight(Integer weight) {
        this.weight = weight;
    }

    public String getZone() {
        return this.zone;
    }

    public void setZone(String zone) {
        this.zone = zone;
    }
}
