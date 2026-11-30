package com.sdkwork.cloudrouter.backend.model;


public class AdminAnalyticsSummary {
    private String activeModels;
    private String activeUsers;
    private String averagePointsPerRequest;
    private String averageTokensPerRequest;
    private String errorRate;
    private String failedRequests;
    private String successfulRequests;
    private String totalPoints;
    private String totalRequests;
    private String totalTokens;
    private String totalUsers;
    private String upstreamCost;

    public String getActiveModels() {
        return this.activeModels;
    }

    public void setActiveModels(String activeModels) {
        this.activeModels = activeModels;
    }

    public String getActiveUsers() {
        return this.activeUsers;
    }

    public void setActiveUsers(String activeUsers) {
        this.activeUsers = activeUsers;
    }

    public String getAveragePointsPerRequest() {
        return this.averagePointsPerRequest;
    }

    public void setAveragePointsPerRequest(String averagePointsPerRequest) {
        this.averagePointsPerRequest = averagePointsPerRequest;
    }

    public String getAverageTokensPerRequest() {
        return this.averageTokensPerRequest;
    }

    public void setAverageTokensPerRequest(String averageTokensPerRequest) {
        this.averageTokensPerRequest = averageTokensPerRequest;
    }

    public String getErrorRate() {
        return this.errorRate;
    }

    public void setErrorRate(String errorRate) {
        this.errorRate = errorRate;
    }

    public String getFailedRequests() {
        return this.failedRequests;
    }

    public void setFailedRequests(String failedRequests) {
        this.failedRequests = failedRequests;
    }

    public String getSuccessfulRequests() {
        return this.successfulRequests;
    }

    public void setSuccessfulRequests(String successfulRequests) {
        this.successfulRequests = successfulRequests;
    }

    public String getTotalPoints() {
        return this.totalPoints;
    }

    public void setTotalPoints(String totalPoints) {
        this.totalPoints = totalPoints;
    }

    public String getTotalRequests() {
        return this.totalRequests;
    }

    public void setTotalRequests(String totalRequests) {
        this.totalRequests = totalRequests;
    }

    public String getTotalTokens() {
        return this.totalTokens;
    }

    public void setTotalTokens(String totalTokens) {
        this.totalTokens = totalTokens;
    }

    public String getTotalUsers() {
        return this.totalUsers;
    }

    public void setTotalUsers(String totalUsers) {
        this.totalUsers = totalUsers;
    }

    public String getUpstreamCost() {
        return this.upstreamCost;
    }

    public void setUpstreamCost(String upstreamCost) {
        this.upstreamCost = upstreamCost;
    }
}
