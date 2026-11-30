package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamAccountGroupMemberListResponse {
    private List<UpstreamAccountGroupMember> items;
    private PageInfo pageInfo;

    public List<UpstreamAccountGroupMember> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamAccountGroupMember> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
