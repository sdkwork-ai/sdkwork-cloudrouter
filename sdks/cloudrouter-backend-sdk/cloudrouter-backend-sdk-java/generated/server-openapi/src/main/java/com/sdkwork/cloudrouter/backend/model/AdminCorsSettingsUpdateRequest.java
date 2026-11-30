package com.sdkwork.cloudrouter.backend.model;

import java.util.Map;

public class AdminCorsSettingsUpdateRequest {
    private Boolean clearEnvironmentOverride;
    private Map<String, Object> defaults;
    private String environment;
    private Map<String, Object> environmentOverride;
    private String expectedVersion;

    public Boolean getClearEnvironmentOverride() {
        return this.clearEnvironmentOverride;
    }

    public void setClearEnvironmentOverride(Boolean clearEnvironmentOverride) {
        this.clearEnvironmentOverride = clearEnvironmentOverride;
    }

    public Map<String, Object> getDefaults() {
        return this.defaults;
    }

    public void setDefaults(Map<String, Object> defaults) {
        this.defaults = defaults;
    }

    public String getEnvironment() {
        return this.environment;
    }

    public void setEnvironment(String environment) {
        this.environment = environment;
    }

    public Map<String, Object> getEnvironmentOverride() {
        return this.environmentOverride;
    }

    public void setEnvironmentOverride(Map<String, Object> environmentOverride) {
        this.environmentOverride = environmentOverride;
    }

    public String getExpectedVersion() {
        return this.expectedVersion;
    }

    public void setExpectedVersion(String expectedVersion) {
        this.expectedVersion = expectedVersion;
    }
}
