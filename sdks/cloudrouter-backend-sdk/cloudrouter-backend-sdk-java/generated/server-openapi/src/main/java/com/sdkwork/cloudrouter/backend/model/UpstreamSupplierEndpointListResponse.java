package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamSupplierEndpointListResponse {
    private List<UpstreamSupplierEndpoint> items;
    private PageInfo pageInfo;

    public List<UpstreamSupplierEndpoint> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamSupplierEndpoint> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
