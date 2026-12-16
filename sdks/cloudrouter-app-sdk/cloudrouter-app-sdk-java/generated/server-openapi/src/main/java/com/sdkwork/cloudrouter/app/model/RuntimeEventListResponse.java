package com.sdkwork.cloudrouter.app.model;

import java.util.List;

public class RuntimeEventListResponse {
    private List<RuntimeEventItem> items;
    private PageInfo pageInfo;

    public List<RuntimeEventItem> getItems() {
        return this.items;
    }

    public void setItems(List<RuntimeEventItem> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
