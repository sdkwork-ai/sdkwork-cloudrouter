package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamAccountGroupMemberCollection {
    private String id;
    private List<UpstreamAccountGroupMember> items;

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public List<UpstreamAccountGroupMember> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamAccountGroupMember> items) {
        this.items = items;
    }
}
