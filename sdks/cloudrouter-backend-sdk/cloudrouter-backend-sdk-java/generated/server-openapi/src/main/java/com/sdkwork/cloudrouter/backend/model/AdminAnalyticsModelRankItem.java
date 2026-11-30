package com.sdkwork.cloudrouter.backend.model;


public class AdminAnalyticsModelRankItem {
    private String averageTokensPerRequest;
    private String catalogKey;
    private String errorRate;
    private String modality;
    private String model;
    private String points;
    private Integer rank;
    private String requestCount;
    private String totalTokens;
    private String upstreamCost;
    private String userCount;
    private String vendor;

    public String getAverageTokensPerRequest() {
        return this.averageTokensPerRequest;
    }

    public void setAverageTokensPerRequest(String averageTokensPerRequest) {
        this.averageTokensPerRequest = averageTokensPerRequest;
    }

    public String getCatalogKey() {
        return this.catalogKey;
    }

    public void setCatalogKey(String catalogKey) {
        this.catalogKey = catalogKey;
    }

    public String getErrorRate() {
        return this.errorRate;
    }

    public void setErrorRate(String errorRate) {
        this.errorRate = errorRate;
    }

    public String getModality() {
        return this.modality;
    }

    public void setModality(String modality) {
        this.modality = modality;
    }

    public String getModel() {
        return this.model;
    }

    public void setModel(String model) {
        this.model = model;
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

    public String getUpstreamCost() {
        return this.upstreamCost;
    }

    public void setUpstreamCost(String upstreamCost) {
        this.upstreamCost = upstreamCost;
    }

    public String getUserCount() {
        return this.userCount;
    }

    public void setUserCount(String userCount) {
        this.userCount = userCount;
    }

    public String getVendor() {
        return this.vendor;
    }

    public void setVendor(String vendor) {
        this.vendor = vendor;
    }
}
