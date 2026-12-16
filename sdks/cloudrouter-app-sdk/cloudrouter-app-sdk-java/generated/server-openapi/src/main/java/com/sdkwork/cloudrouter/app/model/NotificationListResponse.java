package com.sdkwork.cloudrouter.app.model;

import java.util.List;

public class NotificationListResponse {
    private List<NotificationItem> items;
    private PageInfo pageInfo;

    public List<NotificationItem> getItems() {
        return this.items;
    }

    public void setItems(List<NotificationItem> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
