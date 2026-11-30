package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminReferralRelationListResponse {
    private List<AdminReferralRelation> items;
    private PageInfo pageInfo;

    public List<AdminReferralRelation> getItems() {
        return this.items;
    }

    public void setItems(List<AdminReferralRelation> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
