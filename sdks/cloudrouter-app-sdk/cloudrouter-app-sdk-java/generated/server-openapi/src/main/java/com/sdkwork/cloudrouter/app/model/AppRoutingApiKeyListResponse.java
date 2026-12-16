package com.sdkwork.cloudrouter.app.model;

import java.util.List;

public class AppRoutingApiKeyListResponse {
    private List<AppRoutingApiKey> items;
    private PageInfo pageInfo;

    public List<AppRoutingApiKey> getItems() {
        return this.items;
    }

    public void setItems(List<AppRoutingApiKey> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
