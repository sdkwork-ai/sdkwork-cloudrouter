package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AiCollectionItemsReplaceRequest {
    private List<AiCollectionItemInput> items;

    public List<AiCollectionItemInput> getItems() {
        return this.items;
    }

    public void setItems(List<AiCollectionItemInput> items) {
        this.items = items;
    }
}
