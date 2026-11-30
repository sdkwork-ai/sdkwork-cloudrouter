package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminRecordPage {
    private List<AdminRecordLogItem> items;
    private PageInfo pageInfo;

    public List<AdminRecordLogItem> getItems() {
        return this.items;
    }

    public void setItems(List<AdminRecordLogItem> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
