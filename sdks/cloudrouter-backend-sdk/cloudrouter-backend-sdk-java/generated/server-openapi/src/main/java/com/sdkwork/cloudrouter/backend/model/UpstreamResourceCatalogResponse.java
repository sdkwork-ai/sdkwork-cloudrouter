package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamResourceCatalogResponse {
    private List<UpstreamResourceGroupCatalogItem> resourceGroups;
    private List<UpstreamResourceCatalogItem> resources;

    public List<UpstreamResourceGroupCatalogItem> getResourceGroups() {
        return this.resourceGroups;
    }

    public void setResourceGroups(List<UpstreamResourceGroupCatalogItem> resourceGroups) {
        this.resourceGroups = resourceGroups;
    }

    public List<UpstreamResourceCatalogItem> getResources() {
        return this.resources;
    }

    public void setResources(List<UpstreamResourceCatalogItem> resources) {
        this.resources = resources;
    }
}
