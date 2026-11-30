package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class DataCenterSourcePage {
    private List<DataCenterSource> items;
    private PageInfo pageInfo;

    public List<DataCenterSource> getItems() {
        return this.items;
    }

    public void setItems(List<DataCenterSource> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
