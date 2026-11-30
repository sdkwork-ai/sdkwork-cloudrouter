package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminStorageQuotaPolicyListResponse {
    private List<AdminStorageQuotaPolicy> items;
    private PageInfo pageInfo;

    public List<AdminStorageQuotaPolicy> getItems() {
        return this.items;
    }

    public void setItems(List<AdminStorageQuotaPolicy> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
