package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class OfficialPricingProductCatalogResponse {
    private List<OfficialPricingProductGroupFacet> groups;
    private List<OfficialPricingProductGroup> items;
    private PageInfo pageInfo;
    private List<OfficialPricingProductRegionFacet> regions;
    private List<OfficialPricingProductVendorFacet> vendors;

    public List<OfficialPricingProductGroupFacet> getGroups() {
        return this.groups;
    }

    public void setGroups(List<OfficialPricingProductGroupFacet> groups) {
        this.groups = groups;
    }

    public List<OfficialPricingProductGroup> getItems() {
        return this.items;
    }

    public void setItems(List<OfficialPricingProductGroup> items) {
        this.items = items;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }

    public List<OfficialPricingProductRegionFacet> getRegions() {
        return this.regions;
    }

    public void setRegions(List<OfficialPricingProductRegionFacet> regions) {
        this.regions = regions;
    }

    public List<OfficialPricingProductVendorFacet> getVendors() {
        return this.vendors;
    }

    public void setVendors(List<OfficialPricingProductVendorFacet> vendors) {
        this.vendors = vendors;
    }
}
