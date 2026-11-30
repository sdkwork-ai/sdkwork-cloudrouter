package com.sdkwork.cloudrouter.backend.model;

import java.util.List;
import java.util.Map;

public class CacheOverview {
    private List<Map<String, String>> instances;
    private List<Map<String, String>> namespacePolicies;
    private Map<String, String> summary;

    public List<Map<String, String>> getInstances() {
        return this.instances;
    }

    public void setInstances(List<Map<String, String>> instances) {
        this.instances = instances;
    }

    public List<Map<String, String>> getNamespacePolicies() {
        return this.namespacePolicies;
    }

    public void setNamespacePolicies(List<Map<String, String>> namespacePolicies) {
        this.namespacePolicies = namespacePolicies;
    }

    public Map<String, String> getSummary() {
        return this.summary;
    }

    public void setSummary(Map<String, String> summary) {
        this.summary = summary;
    }
}
