package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class OfficialPricingCatalogResponse {
    private List<OfficialPricingValueFacet> currencies;
    private List<OfficialPricingGroupFacet> groups;
    private List<OfficialPricingRate> items;
    private List<OfficialPricingMeterFacet> meters;
    private PageInfo pageInfo;
    private List<OfficialPricingRegionFacet> regions;
    private List<OfficialPricingValueFacet> vendors;

    public List<OfficialPricingValueFacet> getCurrencies() {
        return this.currencies;
    }

    public void setCurrencies(List<OfficialPricingValueFacet> currencies) {
        this.currencies = currencies;
    }

    public List<OfficialPricingGroupFacet> getGroups() {
        return this.groups;
    }

    public void setGroups(List<OfficialPricingGroupFacet> groups) {
        this.groups = groups;
    }

    public List<OfficialPricingRate> getItems() {
        return this.items;
    }

    public void setItems(List<OfficialPricingRate> items) {
        this.items = items;
    }

    public List<OfficialPricingMeterFacet> getMeters() {
        return this.meters;
    }

    public void setMeters(List<OfficialPricingMeterFacet> meters) {
        this.meters = meters;
    }

    public PageInfo getPageInfo() {
        return this.pageInfo;
    }

    public void setPageInfo(PageInfo pageInfo) {
        this.pageInfo = pageInfo;
    }

    public List<OfficialPricingRegionFacet> getRegions() {
        return this.regions;
    }

    public void setRegions(List<OfficialPricingRegionFacet> regions) {
        this.regions = regions;
    }

    public List<OfficialPricingValueFacet> getVendors() {
        return this.vendors;
    }

    public void setVendors(List<OfficialPricingValueFacet> vendors) {
        this.vendors = vendors;
    }
}
