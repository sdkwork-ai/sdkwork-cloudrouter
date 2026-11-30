package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamAccountGroupResourcePriceListResponse {
    private List<UpstreamAccountGroupResourcePrice> items;
    private PageInfo pageInfo;

    public List<UpstreamAccountGroupResourcePrice> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamAccountGroupResourcePrice> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
