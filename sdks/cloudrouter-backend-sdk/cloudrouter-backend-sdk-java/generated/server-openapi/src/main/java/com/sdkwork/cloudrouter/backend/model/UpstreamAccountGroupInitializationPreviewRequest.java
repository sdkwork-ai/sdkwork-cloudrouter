package com.sdkwork.cloudrouter.backend.model;

import java.util.List;
import java.util.Map;

public class UpstreamAccountGroupInitializationPreviewRequest {
    private List<Map<String, Object>> existingModels;
    private String groupType;
    private List<String> vendorCodes;

    public List<Map<String, Object>> getExistingModels() {
        return this.existingModels;
    }

    public void setExistingModels(List<Map<String, Object>> existingModels) {
        this.existingModels = existingModels;
    }

    public String getGroupType() {
        return this.groupType;
    }

    public void setGroupType(String groupType) {
        this.groupType = groupType;
    }

    public List<String> getVendorCodes() {
        return this.vendorCodes;
    }

    public void setVendorCodes(List<String> vendorCodes) {
        this.vendorCodes = vendorCodes;
    }
}
