package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamAccountGroupModelListEntry {
    private List<String> models;
    private String vendorCode;

    public List<String> getModels() {
        return this.models;
    }

    public void setModels(List<String> models) {
        this.models = models;
    }

    public String getVendorCode() {
        return this.vendorCode;
    }

    public void setVendorCode(String vendorCode) {
        this.vendorCode = vendorCode;
    }
}
