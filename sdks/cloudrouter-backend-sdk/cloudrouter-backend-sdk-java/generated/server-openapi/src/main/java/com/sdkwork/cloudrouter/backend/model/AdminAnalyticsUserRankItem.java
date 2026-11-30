package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AdminAnalyticsUserRankItem {
    private String email;
    private List<AdminAnalyticsPieItem> modelDistribution;
    private String points;
    private Integer rank;
    private String requestCount;
    private String totalTokens;
    private String userId;
    private String userName;

    public String getEmail() {
        return this.email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public List<AdminAnalyticsPieItem> getModelDistribution() {
        return this.modelDistribution;
    }

    public void setModelDistribution(List<AdminAnalyticsPieItem> modelDistribution) {
        this.modelDistribution = modelDistribution;
    }

    public String getPoints() {
        return this.points;
    }

    public void setPoints(String points) {
        this.points = points;
    }

    public Integer getRank() {
        return this.rank;
    }

    public void setRank(Integer rank) {
        this.rank = rank;
    }

    public String getRequestCount() {
        return this.requestCount;
    }

    public void setRequestCount(String requestCount) {
        this.requestCount = requestCount;
    }

    public String getTotalTokens() {
        return this.totalTokens;
    }

    public void setTotalTokens(String totalTokens) {
        this.totalTokens = totalTokens;
    }

    public String getUserId() {
        return this.userId;
    }

    public void setUserId(String userId) {
        this.userId = userId;
    }

    public String getUserName() {
        return this.userName;
    }

    public void setUserName(String userName) {
        this.userName = userName;
    }
}
