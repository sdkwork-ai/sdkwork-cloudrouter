package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminStorageReconciliationRunListResponse {
    private List<AdminStorageReconciliationRun> items;
    private PageInfo pageInfo;

    public List<AdminStorageReconciliationRun> getItems() {
        return this.items;
    }

    public void setItems(List<AdminStorageReconciliationRun> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
