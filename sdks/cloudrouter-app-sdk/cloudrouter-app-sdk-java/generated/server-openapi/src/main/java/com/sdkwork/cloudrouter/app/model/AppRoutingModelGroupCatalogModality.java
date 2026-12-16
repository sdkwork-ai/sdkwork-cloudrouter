package com.sdkwork.cloudrouter.app.model;

import java.util.List;

public class AppRoutingModelGroupCatalogModality {
    private String modality;
    private List<AppRoutingModelGroupCatalogVendor> vendors;

    public String getModality() {
        return this.modality;
    }

    public void setModality(String modality) {
        this.modality = modality;
    }

    public List<AppRoutingModelGroupCatalogVendor> getVendors() {
        return this.vendors;
    }

    public void setVendors(List<AppRoutingModelGroupCatalogVendor> vendors) {
        this.vendors = vendors;
    }
}
