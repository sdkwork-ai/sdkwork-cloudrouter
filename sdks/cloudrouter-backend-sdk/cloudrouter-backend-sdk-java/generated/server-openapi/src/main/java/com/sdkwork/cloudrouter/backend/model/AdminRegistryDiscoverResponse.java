package com.sdkwork.cloudrouter.backend.model;

import java.util.List;
import java.util.Map;

public class AdminRegistryDiscoverResponse {
    private String serviceName;
    private List<Map<String, Object>> targets;

    public String getServiceName() {
        return this.serviceName;
    }

    public void setServiceName(String serviceName) {
        this.serviceName = serviceName;
    }

    public List<Map<String, Object>> getTargets() {
        return this.targets;
    }

    public void setTargets(List<Map<String, Object>> targets) {
        this.targets = targets;
    }
}
