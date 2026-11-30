package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class ReplaceUpstreamAccountGroupMembersRequest {
    private List<UpstreamAccountGroupMemberInput> items;

    public List<UpstreamAccountGroupMemberInput> getItems() {
        return this.items;
    }

    public void setItems(List<UpstreamAccountGroupMemberInput> items) {
        this.items = items;
    }
}
