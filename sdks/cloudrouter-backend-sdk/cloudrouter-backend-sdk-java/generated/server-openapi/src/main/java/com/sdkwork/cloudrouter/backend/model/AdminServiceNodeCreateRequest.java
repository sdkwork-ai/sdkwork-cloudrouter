package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminServiceNodeCreateRequest {
    private String baseUrl;
    private String deploymentProfile;
    private String domain;
    private List<String> domains;
    private String ip;
    private String name;
    private String remark;
    private String status;

    public String getBaseUrl() {
        return this.baseUrl;
    }

    public void setBaseUrl(String baseUrl) {
        this.baseUrl = baseUrl;
    }

    public String getDeploymentProfile() {
        return this.deploymentProfile;
    }

    public void setDeploymentProfile(String deploymentProfile) {
        this.deploymentProfile = deploymentProfile;
    }

    public String getDomain() {
        return this.domain;
    }

    public void setDomain(String domain) {
        this.domain = domain;
    }

    public List<String> getDomains() {
        return this.domains;
    }

    public void setDomains(List<String> domains) {
        this.domains = domains;
    }

    public String getIp() {
        return this.ip;
    }

    public void setIp(String ip) {
        this.ip = ip;
    }

    public String getName() {
        return this.name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getRemark() {
        return this.remark;
    }

    public void setRemark(String remark) {
        this.remark = remark;
    }

    public String getStatus() {
        return this.status;
    }

    public void setStatus(String status) {
        this.status = status;
    }
}
