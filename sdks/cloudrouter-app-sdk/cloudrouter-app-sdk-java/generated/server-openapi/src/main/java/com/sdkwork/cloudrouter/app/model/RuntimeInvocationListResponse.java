package com.sdkwork.cloudrouter.app.model;

import java.util.List;

public class RuntimeInvocationListResponse {
    private List<RuntimeInvocationItem> items;
    private PageInfo pageInfo;

    public List<RuntimeInvocationItem> getItems() {
        return this.items;
    }

    public void setItems(List<RuntimeInvocationItem> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
