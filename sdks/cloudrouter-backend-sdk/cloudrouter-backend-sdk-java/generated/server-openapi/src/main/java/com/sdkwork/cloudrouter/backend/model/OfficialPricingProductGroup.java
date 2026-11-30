package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class OfficialPricingProductGroup {
    private List<OfficialPricingRegionOption> availableRegions;
    private String catalogKey;
    private String currencyCode;
    private String defaultRegionCode;
    private List<String> groupCodes;
    private String groupKey;
    private String priceBookCode;
    private String priceBookVersion;
    private String productCode;
    private String productDisplayName;
    private String productKind;
    private String providerCode;
    private List<OfficialPricingRate> rates;
    private String regionCode;
    private Boolean regionFallback;
    private String resourceCode;
    private String resourceDisplayName;
    private String resourceType;
    private String vendorCode;

    public List<OfficialPricingRegionOption> getAvailableRegions() {
        return this.availableRegions;
    }

    public void setAvailableRegions(List<OfficialPricingRegionOption> availableRegions) {
        this.availableRegions = availableRegions;
    }

    public String getCatalogKey() {
        return this.catalogKey;
    }

    public void setCatalogKey(String catalogKey) {
        this.catalogKey = catalogKey;
    }

    public String getCurrencyCode() {
        return this.currencyCode;
    }

    public void setCurrencyCode(String currencyCode) {
        this.currencyCode = currencyCode;
    }

    public String getDefaultRegionCode() {
        return this.defaultRegionCode;
    }

    public void setDefaultRegionCode(String defaultRegionCode) {
        this.defaultRegionCode = defaultRegionCode;
    }

    public List<String> getGroupCodes() {
        return this.groupCodes;
    }

    public void setGroupCodes(List<String> groupCodes) {
        this.groupCodes = groupCodes;
    }

    public String getGroupKey() {
        return this.groupKey;
    }

    public void setGroupKey(String groupKey) {
        this.groupKey = groupKey;
    }

    public String getPriceBookCode() {
        return this.priceBookCode;
    }

    public void setPriceBookCode(String priceBookCode) {
        this.priceBookCode = priceBookCode;
    }

    public String getPriceBookVersion() {
        return this.priceBookVersion;
    }

    public void setPriceBookVersion(String priceBookVersion) {
        this.priceBookVersion = priceBookVersion;
    }

    public String getProductCode() {
        return this.productCode;
    }

    public void setProductCode(String productCode) {
        this.productCode = productCode;
    }

    public String getProductDisplayName() {
        return this.productDisplayName;
    }

    public void setProductDisplayName(String productDisplayName) {
        this.productDisplayName = productDisplayName;
    }

    public String getProductKind() {
        return this.productKind;
    }

    public void setProductKind(String productKind) {
        this.productKind = productKind;
    }

    public String getProviderCode() {
        return this.providerCode;
    }

    public void setProviderCode(String providerCode) {
        this.providerCode = providerCode;
    }

    public List<OfficialPricingRate> getRates() {
        return this.rates;
    }

    public void setRates(List<OfficialPricingRate> rates) {
        this.rates = rates;
    }

    public String getRegionCode() {
        return this.regionCode;
    }

    public void setRegionCode(String regionCode) {
        this.regionCode = regionCode;
    }

    public Boolean getRegionFallback() {
        return this.regionFallback;
    }

    public void setRegionFallback(Boolean regionFallback) {
        this.regionFallback = regionFallback;
    }

    public String getResourceCode() {
        return this.resourceCode;
    }

    public void setResourceCode(String resourceCode) {
        this.resourceCode = resourceCode;
    }

    public String getResourceDisplayName() {
        return this.resourceDisplayName;
    }

    public void setResourceDisplayName(String resourceDisplayName) {
        this.resourceDisplayName = resourceDisplayName;
    }

    public String getResourceType() {
        return this.resourceType;
    }

    public void setResourceType(String resourceType) {
        this.resourceType = resourceType;
    }

    public String getVendorCode() {
        return this.vendorCode;
    }

    public void setVendorCode(String vendorCode) {
        this.vendorCode = vendorCode;
    }
}
