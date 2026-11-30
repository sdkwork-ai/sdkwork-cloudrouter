package com.sdkwork.cloudrouter.backend.model;


public class OfficialPricingRefreshResponse {
    private String catalogVersion;
    private Boolean changed;
    private Integer deprecatedPriceSettingCount;
    private String mode;
    private Integer modelCount;
    private Integer priceBookCount;
    private Integer priceCount;
    private Integer rateCount;
    private Integer removedPriceSettingCount;
    private Integer restoredPriceSettingCount;
    private String snapshotId;
    private String source;
    private String syncRunId;
    private Boolean synced;
    private Integer vendorCount;

    public String getCatalogVersion() {
        return this.catalogVersion;
    }

    public void setCatalogVersion(String catalogVersion) {
        this.catalogVersion = catalogVersion;
    }

    public Boolean getChanged() {
        return this.changed;
    }

    public void setChanged(Boolean changed) {
        this.changed = changed;
    }

    public Integer getDeprecatedPriceSettingCount() {
        return this.deprecatedPriceSettingCount;
    }

    public void setDeprecatedPriceSettingCount(Integer deprecatedPriceSettingCount) {
        this.deprecatedPriceSettingCount = deprecatedPriceSettingCount;
    }

    public String getMode() {
        return this.mode;
    }

    public void setMode(String mode) {
        this.mode = mode;
    }

    public Integer getModelCount() {
        return this.modelCount;
    }

    public void setModelCount(Integer modelCount) {
        this.modelCount = modelCount;
    }

    public Integer getPriceBookCount() {
        return this.priceBookCount;
    }

    public void setPriceBookCount(Integer priceBookCount) {
        this.priceBookCount = priceBookCount;
    }

    public Integer getPriceCount() {
        return this.priceCount;
    }

    public void setPriceCount(Integer priceCount) {
        this.priceCount = priceCount;
    }

    public Integer getRateCount() {
        return this.rateCount;
    }

    public void setRateCount(Integer rateCount) {
        this.rateCount = rateCount;
    }

    public Integer getRemovedPriceSettingCount() {
        return this.removedPriceSettingCount;
    }

    public void setRemovedPriceSettingCount(Integer removedPriceSettingCount) {
        this.removedPriceSettingCount = removedPriceSettingCount;
    }

    public Integer getRestoredPriceSettingCount() {
        return this.restoredPriceSettingCount;
    }

    public void setRestoredPriceSettingCount(Integer restoredPriceSettingCount) {
        this.restoredPriceSettingCount = restoredPriceSettingCount;
    }

    public String getSnapshotId() {
        return this.snapshotId;
    }

    public void setSnapshotId(String snapshotId) {
        this.snapshotId = snapshotId;
    }

    public String getSource() {
        return this.source;
    }

    public void setSource(String source) {
        this.source = source;
    }

    public String getSyncRunId() {
        return this.syncRunId;
    }

    public void setSyncRunId(String syncRunId) {
        this.syncRunId = syncRunId;
    }

    public Boolean getSynced() {
        return this.synced;
    }

    public void setSynced(Boolean synced) {
        this.synced = synced;
    }

    public Integer getVendorCount() {
        return this.vendorCount;
    }

    public void setVendorCount(Integer vendorCount) {
        this.vendorCount = vendorCount;
    }
}
