package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AiCollectionPage {
    private List<AiCollection> items;
    private PageInfo pageInfo;

    public List<AiCollection> getItems() {
        return this.items;
    }

    public void setItems(List<AiCollection> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
