package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class OfficialUpstreamAccountGroupsInitialization {
    private List<OfficialUpstreamAccountGroupPlanItem> created;
    private Integer createdCount;
    private Boolean dryRun;
    private String locale;
    private List<OfficialUpstreamAccountGroupPlanItem> planned;
    private List<OfficialUpstreamAccountGroupPlanItem> skipped;

    public List<OfficialUpstreamAccountGroupPlanItem> getCreated() {
        return this.created;
    }

    public void setCreated(List<OfficialUpstreamAccountGroupPlanItem> created) {
        this.created = created;
    }

    public Integer getCreatedCount() {
        return this.createdCount;
    }

    public void setCreatedCount(Integer createdCount) {
        this.createdCount = createdCount;
    }

    public Boolean getDryRun() {
        return this.dryRun;
    }

    public void setDryRun(Boolean dryRun) {
        this.dryRun = dryRun;
    }

    public String getLocale() {
        return this.locale;
    }

    public void setLocale(String locale) {
        this.locale = locale;
    }

    public List<OfficialUpstreamAccountGroupPlanItem> getPlanned() {
        return this.planned;
    }

    public void setPlanned(List<OfficialUpstreamAccountGroupPlanItem> planned) {
        this.planned = planned;
    }

    public List<OfficialUpstreamAccountGroupPlanItem> getSkipped() {
        return this.skipped;
    }

    public void setSkipped(List<OfficialUpstreamAccountGroupPlanItem> skipped) {
        this.skipped = skipped;
    }
}
