package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminReferralStatListResponse {
    private List<AdminReferralStat> items;
    private PageInfo pageInfo;

    public List<AdminReferralStat> getItems() {
        return this.items;
    }

    public void setItems(List<AdminReferralStat> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
