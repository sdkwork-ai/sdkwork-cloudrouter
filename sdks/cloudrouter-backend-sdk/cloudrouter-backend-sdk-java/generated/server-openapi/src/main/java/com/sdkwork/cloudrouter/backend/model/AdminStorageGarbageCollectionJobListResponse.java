package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminStorageGarbageCollectionJobListResponse {
    private List<AdminStorageGarbageCollectionJob> items;
    private PageInfo pageInfo;

    public List<AdminStorageGarbageCollectionJob> getItems() {
        return this.items;
    }

    public void setItems(List<AdminStorageGarbageCollectionJob> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
