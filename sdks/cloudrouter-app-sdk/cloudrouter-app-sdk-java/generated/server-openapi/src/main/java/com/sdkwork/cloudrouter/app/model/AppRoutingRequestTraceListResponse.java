package com.sdkwork.cloudrouter.app.model;

import java.util.List;

public class AppRoutingRequestTraceListResponse {
    private List<AppRoutingRequestTrace> items;
    private PageInfo pageInfo;

    public List<AppRoutingRequestTrace> getItems() {
        return this.items;
    }

    public void setItems(List<AppRoutingRequestTrace> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
