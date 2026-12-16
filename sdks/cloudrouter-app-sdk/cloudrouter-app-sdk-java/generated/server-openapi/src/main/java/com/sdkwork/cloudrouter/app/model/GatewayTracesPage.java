package com.sdkwork.cloudrouter.app.model;

import java.util.List;

public class GatewayTracesPage {
    private List<GatewayTrace> items;
    private PageInfo pageInfo;

    public List<GatewayTrace> getItems() {
        return this.items;
    }

    public void setItems(List<GatewayTrace> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
