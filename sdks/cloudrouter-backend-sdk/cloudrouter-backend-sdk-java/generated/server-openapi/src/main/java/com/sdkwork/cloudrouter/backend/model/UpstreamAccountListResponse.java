package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamAccountListResponse {
    private List<UpstreamAccount> items;
    private PageInfo pageInfo;

    public List<UpstreamAccount> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamAccount> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
