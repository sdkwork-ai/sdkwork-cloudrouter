package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class ReplaceUpstreamSupplierEndpointsRequest {
    private List<UpstreamSupplierEndpointInput> items;

    public List<UpstreamSupplierEndpointInput> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamSupplierEndpointInput> items) {
        this.items = items;
    }
}
