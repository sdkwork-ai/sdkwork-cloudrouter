package com.sdkwork.cloudrouter.backend.model;


public class InitializeOfficialUpstreamAccountGroupsRequest {
    private Boolean dryRun;
    private String locale;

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
}
