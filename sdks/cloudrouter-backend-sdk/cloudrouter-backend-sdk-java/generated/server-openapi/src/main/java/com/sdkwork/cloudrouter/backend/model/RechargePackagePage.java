package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class RechargePackagePage {
    private List<AdminRechargePackage> items;
    private PageInfo pageInfo;

    public List<AdminRechargePackage> getItems() {
        return this.items;
    }

    public void setItems(List<AdminRechargePackage> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
