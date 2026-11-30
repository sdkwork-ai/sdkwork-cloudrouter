package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamSupplierResourceCollection {
    private String id;
    private List<UpstreamResourceEntitlement> items;

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public List<UpstreamResourceEntitlement> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamResourceEntitlement> items) {
        this.items = items;
    }
}
