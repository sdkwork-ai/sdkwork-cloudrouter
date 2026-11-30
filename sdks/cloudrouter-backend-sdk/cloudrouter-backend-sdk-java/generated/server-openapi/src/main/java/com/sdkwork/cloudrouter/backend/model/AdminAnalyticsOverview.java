package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminAnalyticsOverview {
    private String endTime;
    private List<AdminAnalyticsInsight> insights;
    private List<AdminAnalyticsPieItem> modalityDistribution;
    private List<AdminAnalyticsPieItem> modelDistribution;
    private AdminAnalyticsModelRankings modelRankings;
    private Integer rankingSize;
    private String startTime;
    private AdminAnalyticsSummary summary;
    private String timeRange;
    private List<AdminAnalyticsTrendPoint> trend;
    private AdminAnalyticsUserRankings userRankings;

    public String getEndTime() {
        return this.endTime;
    }

    public void setEndTime(String endTime) {
        this.endTime = endTime;
    }

    public List<AdminAnalyticsInsight> getInsights() {
        return this.insights;
    }

    public void setInsights(List<AdminAnalyticsInsight> insights) {
        this.insights = insights;
    }

    public List<AdminAnalyticsPieItem> getModalityDistribution() {
        return this.modalityDistribution;
    }

    public void setModalityDistribution(List<AdminAnalyticsPieItem> modalityDistribution) {
        this.modalityDistribution = modalityDistribution;
    }

    public List<AdminAnalyticsPieItem> getModelDistribution() {
        return this.modelDistribution;
    }

    public void setModelDistribution(List<AdminAnalyticsPieItem> modelDistribution) {
        this.modelDistribution = modelDistribution;
    }

    public AdminAnalyticsModelRankings getModelRankings() {
        return this.modelRankings;
    }

    public void setModelRankings(AdminAnalyticsModelRankings modelRankings) {
        this.modelRankings = modelRankings;
    }

    public Integer getRankingSize() {
        return this.rankingSize;
    }

    public void setRankingSize(Integer rankingSize) {
        this.rankingSize = rankingSize;
    }

    public String getStartTime() {
        return this.startTime;
    }

    public void setStartTime(String startTime) {
        this.startTime = startTime;
    }

    public AdminAnalyticsSummary getSummary() {
        return this.summary;
    }

    public void setSummary(AdminAnalyticsSummary summary) {
        this.summary = summary;
    }

    public String getTimeRange() {
        return this.timeRange;
    }

    public void setTimeRange(String timeRange) {
        this.timeRange = timeRange;
    }

    public List<AdminAnalyticsTrendPoint> getTrend() {
        return this.trend;
    }

    public void setTrend(List<AdminAnalyticsTrendPoint> trend) {
        this.trend = trend;
    }

    public AdminAnalyticsUserRankings getUserRankings() {
        return this.userRankings;
    }

    public void setUserRankings(AdminAnalyticsUserRankings userRankings) {
        this.userRankings = userRankings;
    }
}
