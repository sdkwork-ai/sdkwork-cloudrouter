package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class ReplaceUpstreamAccountGroupResourcePricesRequest {
    private List<UpstreamAccountGroupResourcePriceInput> items;

    public List<UpstreamAccountGroupResourcePriceInput> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamAccountGroupResourcePriceInput> items) {
        this.items = items;
    }
}
