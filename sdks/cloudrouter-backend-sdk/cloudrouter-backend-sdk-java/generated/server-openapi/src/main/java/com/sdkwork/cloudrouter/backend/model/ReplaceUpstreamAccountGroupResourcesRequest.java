package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class ReplaceUpstreamAccountGroupResourcesRequest {
    private List<UpstreamResourceEntitlementInput> items;

    public List<UpstreamResourceEntitlementInput> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamResourceEntitlementInput> items) {
        this.items = items;
    }
}
