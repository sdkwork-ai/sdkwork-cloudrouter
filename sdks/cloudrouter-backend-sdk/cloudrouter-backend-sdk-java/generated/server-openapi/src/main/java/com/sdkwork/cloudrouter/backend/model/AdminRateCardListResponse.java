package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminRateCardListResponse {
    private List<AdminRateCard> items;
    private PageInfo pageInfo;

    public List<AdminRateCard> getItems() {
        return this.items;
    }

    public void setItems(List<AdminRateCard> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
