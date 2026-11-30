package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AiCollectionCategoryPage {
    private List<AiCollectionCategory> items;
    private PageInfo pageInfo;

    public List<AiCollectionCategory> getItems() {
        return this.items;
    }

    public void setItems(List<AiCollectionCategory> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
