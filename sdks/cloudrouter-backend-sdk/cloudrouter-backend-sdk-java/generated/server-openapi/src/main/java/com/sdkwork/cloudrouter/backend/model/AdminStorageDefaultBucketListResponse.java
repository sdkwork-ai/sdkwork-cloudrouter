package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminStorageDefaultBucketListResponse {
    private List<AdminStorageDefaultBucket> items;
    private PageInfo pageInfo;

    public List<AdminStorageDefaultBucket> getItems() {
        return this.items;
    }

    public void setItems(List<AdminStorageDefaultBucket> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
