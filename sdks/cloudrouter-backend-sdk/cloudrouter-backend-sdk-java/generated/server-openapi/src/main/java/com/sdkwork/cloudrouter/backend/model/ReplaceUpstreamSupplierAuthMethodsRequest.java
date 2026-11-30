package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class ReplaceUpstreamSupplierAuthMethodsRequest {
    private List<UpstreamSupplierAuthMethodInput> items;

    public List<UpstreamSupplierAuthMethodInput> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamSupplierAuthMethodInput> items) {
        this.items = items;
    }
}
