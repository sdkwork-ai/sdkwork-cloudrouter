package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class DataCenterAuditPage {
    private List<DataCenterAudit> items;
    private PageInfo pageInfo;

    public List<DataCenterAudit> getItems() {
        return this.items;
    }

    public void setItems(List<DataCenterAudit> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
