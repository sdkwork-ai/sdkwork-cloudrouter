package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminRegistryInstancePage {
    private List<AdminRegistryInstanceItem> items;
    private PageInfo pageInfo;

    public List<AdminRegistryInstanceItem> getItems() {
        return this.items;
    }

    public void setItems(List<AdminRegistryInstanceItem> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
