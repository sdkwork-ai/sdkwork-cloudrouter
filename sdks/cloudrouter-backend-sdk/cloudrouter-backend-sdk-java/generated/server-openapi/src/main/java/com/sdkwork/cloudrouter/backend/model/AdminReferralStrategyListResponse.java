package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminReferralStrategyListResponse {
    private List<AdminReferralStrategy> items;
    private PageInfo pageInfo;

    public List<AdminReferralStrategy> getItems() {
        return this.items;
    }

    public void setItems(List<AdminReferralStrategy> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
