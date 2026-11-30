package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminExchangeRuleListResponse {
    private List<AdminExchangeRule> items;
    private PageInfo pageInfo;

    public List<AdminExchangeRule> getItems() {
        return this.items;
    }

    public void setItems(List<AdminExchangeRule> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
