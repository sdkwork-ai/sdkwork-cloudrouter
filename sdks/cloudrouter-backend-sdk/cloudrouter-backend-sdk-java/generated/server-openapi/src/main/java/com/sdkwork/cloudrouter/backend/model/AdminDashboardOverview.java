package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminDashboardOverview {
    private String activeUsers;
    private List<AdminDashboardPieChartItem> modelDistribution;
    private List<AdminDashboardPieChartItem> multimodal;
    private List<AdminDashboardRecentUsageItem> recentUsage;
    private List<AdminDashboardTrafficItem> traffic;
    private List<AdminDashboardPieChartItem> userConsumption;

    public String getActiveUsers() {
        return this.activeUsers;
    }

    public void setActiveUsers(String activeUsers) {
        this.activeUsers = activeUsers;
    }

    public List<AdminDashboardPieChartItem> getModelDistribution() {
        return this.modelDistribution;
    }

    public void setModelDistribution(List<AdminDashboardPieChartItem> modelDistribution) {
        this.modelDistribution = modelDistribution;
    }

    public List<AdminDashboardPieChartItem> getMultimodal() {
        return this.multimodal;
    }

    public void setMultimodal(List<AdminDashboardPieChartItem> multimodal) {
        this.multimodal = multimodal;
    }

    public List<AdminDashboardRecentUsageItem> getRecentUsage() {
        return this.recentUsage;
    }

    public void setRecentUsage(List<AdminDashboardRecentUsageItem> recentUsage) {
        this.recentUsage = recentUsage;
    }

    public List<AdminDashboardTrafficItem> getTraffic() {
        return this.traffic;
    }

    public void setTraffic(List<AdminDashboardTrafficItem> traffic) {
        this.traffic = traffic;
    }

    public List<AdminDashboardPieChartItem> getUserConsumption() {
        return this.userConsumption;
    }

    public void setUserConsumption(List<AdminDashboardPieChartItem> userConsumption) {
        this.userConsumption = userConsumption;
    }
}
