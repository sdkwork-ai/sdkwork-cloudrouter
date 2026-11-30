package com.sdkwork.cloudrouter.backend.model;

import java.util.List;
import java.util.Map;

public class AdminCorsSettingsResponse {
    private String appliedAt;
    private Integer cacheTtlSeconds;
    private Map<String, Object> defaults;
    private Map<String, Object> deployment;
    private Map<String, Object> effective;
    private String environment;
    private List<String> environmentOptions;
    private Map<String, Object> environmentOverride;
    private List<Map<String, Object>> origins;
    private Boolean productionLike;
    private String version;

    public String getAppliedAt() {
        return this.appliedAt;
    }

    public void setAppliedAt(String appliedAt) {
        this.appliedAt = appliedAt;
    }

    public Integer getCacheTtlSeconds() {
        return this.cacheTtlSeconds;
    }

    public void setCacheTtlSeconds(Integer cacheTtlSeconds) {
        this.cacheTtlSeconds = cacheTtlSeconds;
    }

    public Map<String, Object> getDefaults() {
        return this.defaults;
    }

    public void setDefaults(Map<String, Object> defaults) {
        this.defaults = defaults;
    }

    public Map<String, Object> getDeployment() {
        return this.deployment;
    }

    public void setDeployment(Map<String, Object> deployment) {
        this.deployment = deployment;
    }

    public Map<String, Object> getEffective() {
        return this.effective;
    }

    public void setEffective(Map<String, Object> effective) {
        this.effective = effective;
    }

    public String getEnvironment() {
        return this.environment;
    }

    public void setEnvironment(String environment) {
        this.environment = environment;
    }

    public List<String> getEnvironmentOptions() {
        return this.environmentOptions;
    }

    public void setEnvironmentOptions(List<String> environmentOptions) {
        this.environmentOptions = environmentOptions;
    }

    public Map<String, Object> getEnvironmentOverride() {
        return this.environmentOverride;
    }

    public void setEnvironmentOverride(Map<String, Object> environmentOverride) {
        this.environmentOverride = environmentOverride;
    }

    public List<Map<String, Object>> getOrigins() {
        return this.origins;
    }

    public void setOrigins(List<Map<String, Object>> origins) {
        this.origins = origins;
    }

    public Boolean getProductionLike() {
        return this.productionLike;
    }

    public void setProductionLike(Boolean productionLike) {
        this.productionLike = productionLike;
    }

    public String getVersion() {
        return this.version;
    }

    public void setVersion(String version) {
        this.version = version;
    }
}
