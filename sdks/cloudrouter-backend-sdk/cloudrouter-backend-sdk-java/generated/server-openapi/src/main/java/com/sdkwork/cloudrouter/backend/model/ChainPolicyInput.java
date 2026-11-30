package com.sdkwork.cloudrouter.backend.model;

import java.util.Map;

public class ChainPolicyInput {
    private Map<String, Object> concurrency;
    private Map<String, Object> ipAccess;
    private String policyName;
    private Map<String, Object> stages;

    public Map<String, Object> getConcurrency() {
        return this.concurrency;
    }

    public void setConcurrency(Map<String, Object> concurrency) {
        this.concurrency = concurrency;
    }

    public Map<String, Object> getIpAccess() {
        return this.ipAccess;
    }

    public void setIpAccess(Map<String, Object> ipAccess) {
        this.ipAccess = ipAccess;
    }

    public String getPolicyName() {
        return this.policyName;
    }

    public void setPolicyName(String policyName) {
        this.policyName = policyName;
    }

    public Map<String, Object> getStages() {
        return this.stages;
    }

    public void setStages(Map<String, Object> stages) {
        this.stages = stages;
    }
}
