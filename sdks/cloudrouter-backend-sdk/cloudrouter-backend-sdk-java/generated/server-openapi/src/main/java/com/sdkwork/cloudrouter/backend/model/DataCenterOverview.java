package com.sdkwork.cloudrouter.backend.model;


public class DataCenterOverview {
    private String pendingExports;
    private String sources;
    private String successRate;
    private String tables;
    private String todayInstances;

    public String getPendingExports() {
        return this.pendingExports;
    }

    public void setPendingExports(String pendingExports) {
        this.pendingExports = pendingExports;
    }

    public String getSources() {
        return this.sources;
    }

    public void setSources(String sources) {
        this.sources = sources;
    }

    public String getSuccessRate() {
        return this.successRate;
    }

    public void setSuccessRate(String successRate) {
        this.successRate = successRate;
    }

    public String getTables() {
        return this.tables;
    }

    public void setTables(String tables) {
        this.tables = tables;
    }

    public String getTodayInstances() {
        return this.todayInstances;
    }

    public void setTodayInstances(String todayInstances) {
        this.todayInstances = todayInstances;
    }
}
