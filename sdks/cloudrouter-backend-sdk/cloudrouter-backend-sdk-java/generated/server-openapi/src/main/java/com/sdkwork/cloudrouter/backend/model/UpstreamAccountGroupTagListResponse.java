package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamAccountGroupTagListResponse {
    private List<UpstreamAccountGroupTag> items;
    private PageInfo pageInfo;

    public List<UpstreamAccountGroupTag> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamAccountGroupTag> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
