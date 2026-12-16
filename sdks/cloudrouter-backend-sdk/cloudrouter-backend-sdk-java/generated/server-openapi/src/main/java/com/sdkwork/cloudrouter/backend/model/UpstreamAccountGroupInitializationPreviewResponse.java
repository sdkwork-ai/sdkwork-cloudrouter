package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamAccountGroupInitializationPreviewResponse {
    private List<UpstreamAccountGroupModelListEntry> models;
    private List<String> vendors;

    public List<UpstreamAccountGroupModelListEntry> getModels() {
        return this.models;
    }

    public void setModels(List<UpstreamAccountGroupModelListEntry> models) {
        this.models = models;
    }

    public List<String> getVendors() {
        return this.vendors;
    }

    public void setVendors(List<String> vendors) {
        this.vendors = vendors;
    }
}
