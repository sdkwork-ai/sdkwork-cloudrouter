package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamAccountCredentialListResponse {
    private List<UpstreamAccountCredential> items;
    private PageInfo pageInfo;

    public List<UpstreamAccountCredential> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamAccountCredential> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
