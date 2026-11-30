package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamAccountGroupResourcePriceCollection {
    private String id;
    private List<UpstreamAccountGroupResourcePrice> items;

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public List<UpstreamAccountGroupResourcePrice> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamAccountGroupResourcePrice> items) {
        this.items = items;
    }
}
