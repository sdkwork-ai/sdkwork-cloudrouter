package com.sdkwork.cloudrouter.backend.model;


public class UpstreamResourceEntitlementInput {
    private String grantType;
    private Integer priority;
    private String resourceCode;
    private String resourceGroupCode;
    private Integer status;

    public String getGrantType() {
        return this.grantType;
    }

    public void setGrantType(String grantType) {
        this.grantType = grantType;
    }

    public Integer getPriority() {
        return this.priority;
    }

    public void setPriority(Integer priority) {
        this.priority = priority;
    }

    public String getResourceCode() {
        return this.resourceCode;
    }

    public void setResourceCode(String resourceCode) {
        this.resourceCode = resourceCode;
    }

    public String getResourceGroupCode() {
        return this.resourceGroupCode;
    }

    public void setResourceGroupCode(String resourceGroupCode) {
        this.resourceGroupCode = resourceGroupCode;
    }

    public Integer getStatus() {
        return this.status;
    }

    public void setStatus(Integer status) {
        this.status = status;
    }
}
