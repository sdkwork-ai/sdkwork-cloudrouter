package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamSupplierAuthMethodCollection {
    private String id;
    private List<UpstreamSupplierAuthMethod> items;

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public List<UpstreamSupplierAuthMethod> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamSupplierAuthMethod> items) {
        this.items = items;
    }
}
