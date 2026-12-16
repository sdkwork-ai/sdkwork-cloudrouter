package com.sdkwork.cloudrouter.app.model;

import java.util.List;

public class RuntimeArtifactListResponse {
    private List<RuntimeArtifactItem> items;
    private PageInfo pageInfo;

    public List<RuntimeArtifactItem> getItems() {
        return this.items;
    }

    public void setItems(List<RuntimeArtifactItem> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
