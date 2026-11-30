package com.sdkwork.cloudrouter.backend.model;

import java.util.Map;

public class UpstreamSupplierAuthMethod {
    private String authMethodCode;
    private String authMethodName;
    private String authType;
    private Map<String, String> configSchema;
    private String id;
    private Integer priority;
    private Map<String, Object> runtimeAuthConfig;
    private Integer status;

    public String getAuthMethodCode() {
        return this.authMethodCode;
    }

    public void setAuthMethodCode(String authMethodCode) {
        this.authMethodCode = authMethodCode;
    }

    public String getAuthMethodName() {
        return this.authMethodName;
    }

    public void setAuthMethodName(String authMethodName) {
        this.authMethodName = authMethodName;
    }

    public String getAuthType() {
        return this.authType;
    }

    public void setAuthType(String authType) {
        this.authType = authType;
    }

    public Map<String, String> getConfigSchema() {
        return this.configSchema;
    }

    public void setConfigSchema(Map<String, String> configSchema) {
        this.configSchema = configSchema;
    }

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public Integer getPriority() {
        return this.priority;
    }

    public void setPriority(Integer priority) {
        this.priority = priority;
    }

    public Map<String, Object> getRuntimeAuthConfig() {
        return this.runtimeAuthConfig;
    }

    public void setRuntimeAuthConfig(Map<String, Object> runtimeAuthConfig) {
        this.runtimeAuthConfig = runtimeAuthConfig;
    }

    public Integer getStatus() {
        return this.status;
    }

    public void setStatus(Integer status) {
        this.status = status;
    }
}
