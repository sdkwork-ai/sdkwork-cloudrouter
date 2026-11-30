package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamSupplierEndpointCollection {
    private String id;
    private List<UpstreamSupplierEndpoint> items;

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public List<UpstreamSupplierEndpoint> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamSupplierEndpoint> items) {
        this.items = items;
    }
}
