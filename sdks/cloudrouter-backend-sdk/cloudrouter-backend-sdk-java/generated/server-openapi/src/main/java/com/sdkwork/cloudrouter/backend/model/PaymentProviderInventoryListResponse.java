package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class PaymentProviderInventoryListResponse {
    private List<PaymentProviderInventoryItem> items;
    private PageInfo pageInfo;

    public List<PaymentProviderInventoryItem> getItems() {
        return this.items;
    }

    public void setItems(List<PaymentProviderInventoryItem> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }
}
