package com.sdkwork.cloudrouter.backend.model;

import java.util.List;
import java.util.Map;

public class AdminRecordSummary {
    private String cacheReadTokens;
    private List<Map<String, Object>> costs;
    private String enterpriseOrderId;
    private String firstRequestAt;
    private String inputTokens;
    private String lastRequestAt;
    private String outputTokens;
    private String points;
    private String requestCount;
    private String resolvedSeatRequestCount;
    private String seatId;
    private String totalTokens;
    private String unresolvedSeatRequestCount;

    public String getCacheReadTokens() {
        return this.cacheReadTokens;
    }

    public void setCacheReadTokens(String cacheReadTokens) {
        this.cacheReadTokens = cacheReadTokens;
    }

    public List<Map<String, Object>> getCosts() {
        return this.costs;
    }

    public void setCosts(List<Map<String, Object>> costs) {
        this.costs = costs;
    }

    public String getEnterpriseOrderId() {
        return this.enterpriseOrderId;
    }

    public void setEnterpriseOrderId(String enterpriseOrderId) {
        this.enterpriseOrderId = enterpriseOrderId;
    }

    public String getFirstRequestAt() {
        return this.firstRequestAt;
    }

    public void setFirstRequestAt(String firstRequestAt) {
        this.firstRequestAt = firstRequestAt;
    }

    public String getInputTokens() {
        return this.inputTokens;
    }

    public void setInputTokens(String inputTokens) {
        this.inputTokens = inputTokens;
    }

    public String getLastRequestAt() {
        return this.lastRequestAt;
    }

    public void setLastRequestAt(String lastRequestAt) {
        this.lastRequestAt = lastRequestAt;
    }

    public String getOutputTokens() {
        return this.outputTokens;
    }

    public void setOutputTokens(String outputTokens) {
        this.outputTokens = outputTokens;
    }

    public String getPoints() {
        return this.points;
    }

    public void setPoints(String points) {
        this.points = points;
    }

    public String getRequestCount() {
        return this.requestCount;
    }

    public void setRequestCount(String requestCount) {
        this.requestCount = requestCount;
    }

    public String getResolvedSeatRequestCount() {
        return this.resolvedSeatRequestCount;
    }

    public void setResolvedSeatRequestCount(String resolvedSeatRequestCount) {
        this.resolvedSeatRequestCount = resolvedSeatRequestCount;
    }

    public String getSeatId() {
        return this.seatId;
    }

    public void setSeatId(String seatId) {
        this.seatId = seatId;
    }

    public String getTotalTokens() {
        return this.totalTokens;
    }

    public void setTotalTokens(String totalTokens) {
        this.totalTokens = totalTokens;
    }

    public String getUnresolvedSeatRequestCount() {
        return this.unresolvedSeatRequestCount;
    }

    public void setUnresolvedSeatRequestCount(String unresolvedSeatRequestCount) {
        this.unresolvedSeatRequestCount = unresolvedSeatRequestCount;
    }
}
