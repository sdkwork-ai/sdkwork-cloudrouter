package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminPricingPlanListResponse {
    private List<AdminPricingPlan> items;
    private PageInfo pageInfo;

    public List<AdminPricingPlan> getItems() {
        return this.items;
    }

    public void setItems(List<AdminPricingPlan> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
