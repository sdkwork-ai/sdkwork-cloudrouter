package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminPricingRuleListResponse {
    private List<AdminPricingRule> items;
    private PageInfo pageInfo;

    public List<AdminPricingRule> getItems() {
        return this.items;
    }

    public void setItems(List<AdminPricingRule> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
