package com.sdkwork.cloudrouter.app.model;

import java.util.List;

public class AppRoutingAccountGroupListResponse {
    private List<AppRoutingAccountGroup> items;
    private PageInfo pageInfo;

    public List<AppRoutingAccountGroup> getItems() {
        return this.items;
    }

    public void setItems(List<AppRoutingAccountGroup> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
