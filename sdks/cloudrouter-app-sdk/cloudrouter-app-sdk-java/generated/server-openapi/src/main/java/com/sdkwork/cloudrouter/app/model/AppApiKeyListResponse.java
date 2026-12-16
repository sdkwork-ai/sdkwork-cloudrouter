package com.sdkwork.cloudrouter.app.model;

import java.util.List;

public class AppApiKeyListResponse {
    private List<AppApiKeyItem> items;
    private PageInfo pageInfo;

    public List<AppApiKeyItem> getItems() {
        return this.items;
    }

    public void setItems(List<AppApiKeyItem> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
