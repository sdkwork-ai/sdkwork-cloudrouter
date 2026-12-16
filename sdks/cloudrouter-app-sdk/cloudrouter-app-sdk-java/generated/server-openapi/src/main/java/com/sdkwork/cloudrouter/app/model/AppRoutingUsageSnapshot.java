package com.sdkwork.cloudrouter.app.model;

import java.util.List;

public class AppRoutingUsageSnapshot {
    private List<AppRoutingUsageData> chartData;
    private List<AppRoutingModelStats> modelStats;

    public List<AppRoutingUsageData> getChartData() {
        return this.chartData;
    }

    public void setChartData(List<AppRoutingUsageData> chartData) {
        this.chartData = chartData;
    }

    public List<AppRoutingModelStats> getModelStats() {
        return this.modelStats;
    }

    public void setModelStats(List<AppRoutingModelStats> modelStats) {
        this.modelStats = modelStats;
    }
}
