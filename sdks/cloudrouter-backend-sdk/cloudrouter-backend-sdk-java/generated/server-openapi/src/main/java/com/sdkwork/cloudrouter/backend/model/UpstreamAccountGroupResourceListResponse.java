package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamAccountGroupResourceListResponse {
    private List<UpstreamResourceEntitlement> items;
    private PageInfo pageInfo;

    public List<UpstreamResourceEntitlement> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamResourceEntitlement> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
