package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AiCollectionReleasePage {
    private List<AiCollectionRelease> items;
    private PageInfo pageInfo;

    public List<AiCollectionRelease> getItems() {
        return this.items;
    }

    public void setItems(List<AiCollectionRelease> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
