package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminRechargeRecordPage {
    private List<AdminRechargeRecord> items;
    private PageInfo pageInfo;

    public List<AdminRechargeRecord> getItems() {
        return this.items;
    }

    public void setItems(List<AdminRechargeRecord> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
