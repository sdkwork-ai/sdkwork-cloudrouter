package com.sdkwork.cloudrouter.app.model;

import java.util.List;

public class AppRoutingModelGroups {
    private List<AppRoutingModelGroupOption> groups;
    private String model;

    public List<AppRoutingModelGroupOption> getGroups() {
        return this.groups;
    }

    public void setGroups(List<AppRoutingModelGroupOption> groups) {
        this.groups = groups;
    }

    public String getModel() {
        return this.model;
    }

    public void setModel(String model) {
        this.model = model;
    }
}
