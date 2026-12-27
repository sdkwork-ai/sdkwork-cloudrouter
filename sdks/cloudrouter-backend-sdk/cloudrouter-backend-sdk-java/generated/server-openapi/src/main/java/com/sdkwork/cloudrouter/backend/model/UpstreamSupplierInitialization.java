package com.sdkwork.cloudrouter.backend.model;


public class UpstreamSupplierInitialization {
    private Integer created;
    private Integer skipped;
    private Integer total;
    private Integer updated;

    public Integer getCreated() {
        return this.created;
    }

    public void setCreated(Integer created) {
        this.created = created;
    }

    public Integer getSkipped() {
        return this.skipped;
    }

    public void setSkipped(Integer skipped) {
        this.skipped = skipped;
    }

    public Integer getTotal() {
        return this.total;
    }

    public void setTotal(Integer total) {
        this.total = total;
    }

    public Integer getUpdated() {
        return this.updated;
    }

    public void setUpdated(Integer updated) {
        this.updated = updated;
    }
}
