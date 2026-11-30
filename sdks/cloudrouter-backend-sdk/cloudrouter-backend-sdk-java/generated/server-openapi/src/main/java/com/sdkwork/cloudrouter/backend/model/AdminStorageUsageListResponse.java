package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminStorageUsageListResponse {
    private List<AdminStorageUsage> items;
    private PageInfo pageInfo;

    public List<AdminStorageUsage> getItems() {
        return this.items;
    }

    public void setItems(List<AdminStorageUsage> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
