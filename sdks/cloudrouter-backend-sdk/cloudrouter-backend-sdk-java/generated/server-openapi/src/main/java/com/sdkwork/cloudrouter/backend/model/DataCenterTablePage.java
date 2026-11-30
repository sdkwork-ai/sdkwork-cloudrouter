package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class DataCenterTablePage {
    private List<DataCenterTable> items;
    private PageInfo pageInfo;

    public List<DataCenterTable> getItems() {
        return this.items;
    }

    public void setItems(List<DataCenterTable> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
