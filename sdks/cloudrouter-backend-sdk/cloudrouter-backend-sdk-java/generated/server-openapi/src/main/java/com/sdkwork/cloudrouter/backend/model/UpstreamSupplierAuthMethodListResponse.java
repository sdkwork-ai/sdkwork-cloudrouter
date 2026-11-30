package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamSupplierAuthMethodListResponse {
    private List<UpstreamSupplierAuthMethod> items;
    private PageInfo pageInfo;

    public List<UpstreamSupplierAuthMethod> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamSupplierAuthMethod> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
