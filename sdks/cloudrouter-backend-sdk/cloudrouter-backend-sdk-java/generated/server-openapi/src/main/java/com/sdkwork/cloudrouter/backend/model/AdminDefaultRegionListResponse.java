package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminDefaultRegionListResponse {
    private List<AdminDefaultRegionItem> items;
    private PageInfo pageInfo;

    public List<AdminDefaultRegionItem> getItems() {
        return this.items;
    }

    public void setItems(List<AdminDefaultRegionItem> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
