package com.sdkwork.cloudrouter.open.model;

import java.util.List;

public class OpenAiModelGroupList {
    private List<OpenAiModelGroup> data;
    private String object;

    public List<OpenAiModelGroup> getData() {
        return this.data;
    }

    public void setData(List<OpenAiModelGroup> data) {
        this.data = data;
    }

    public String getObject() {
        return this.object;
    }

    public void setObject(String object) {
        this.object = object;
    }
}
