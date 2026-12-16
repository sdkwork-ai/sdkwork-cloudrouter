package com.sdkwork.cloudrouter.app.model;

import java.util.List;

public class UsageLogsResponse {
    private List<UsageLogItem> items;
    private PageInfo pageInfo;

    public List<UsageLogItem> getItems() {
        return this.items;
    }

    public void setItems(List<UsageLogItem> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
