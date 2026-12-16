package com.sdkwork.cloudrouter.app.model;

import java.util.List;

public class AppRoutingModelGroupCatalogVendor {
    private List<AppRoutingModelGroupCatalogModel> models;
    private String vendorCode;
    private String vendorName;

    public List<AppRoutingModelGroupCatalogModel> getModels() {
        return this.models;
    }

    public void setModels(List<AppRoutingModelGroupCatalogModel> models) {
        this.models = models;
    }

    public String getVendorCode() {
        return this.vendorCode;
    }

    public void setVendorCode(String vendorCode) {
        this.vendorCode = vendorCode;
    }

    public String getVendorName() {
        return this.vendorName;
    }

    public void setVendorName(String vendorName) {
        this.vendorName = vendorName;
    }
}
