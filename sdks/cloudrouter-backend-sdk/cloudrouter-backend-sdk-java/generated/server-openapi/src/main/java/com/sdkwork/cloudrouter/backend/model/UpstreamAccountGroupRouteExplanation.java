package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamAccountGroupRouteExplanation {
    private String accountGroupId;
    private String apiCode;
    private String apiKeyId;
    private String billingMeter;
    private List<UpstreamRouteExplainIssue> blockedReasons;
    private Integer candidateCount;
    private String capability;
    private String catalogKey;
    private String groupCode;
    private String id;
    private String model;
    private String pricingPlanCode;
    private Boolean ready;
    private String resourceCode;
    private List<UpstreamRouteExplainCandidate> selectedCandidates;
    private String source;
    private List<UpstreamRouteExplainIssue> warnings;

    public String getAccountGroupId() {
        return this.accountGroupId;
    }

    public void setAccountGroupId(String accountGroupId) {
        this.accountGroupId = accountGroupId;
    }

    public String getApiCode() {
        return this.apiCode;
    }

    public void setApiCode(String apiCode) {
        this.apiCode = apiCode;
    }

    public String getApiKeyId() {
        return this.apiKeyId;
    }

    public void setApiKeyId(String apiKeyId) {
        this.apiKeyId = apiKeyId;
    }

    public String getBillingMeter() {
        return this.billingMeter;
    }

    public void setBillingMeter(String billingMeter) {
        this.billingMeter = billingMeter;
    }

    public List<UpstreamRouteExplainIssue> getBlockedReasons() {
        return this.blockedReasons;
    }

    public void setBlockedReasons(List<UpstreamRouteExplainIssue> blockedReasons) {
        this.blockedReasons = blockedReasons;
    }

    public Integer getCandidateCount() {
        return this.candidateCount;
    }

    public void setCandidateCount(Integer candidateCount) {
        this.candidateCount = candidateCount;
    }

    public String getCapability() {
        return this.capability;
    }

    public void setCapability(String capability) {
        this.capability = capability;
    }

    public String getCatalogKey() {
        return this.catalogKey;
    }

    public void setCatalogKey(String catalogKey) {
        this.catalogKey = catalogKey;
    }

    public String getGroupCode() {
        return this.groupCode;
    }

    public void setGroupCode(String groupCode) {
        this.groupCode = groupCode;
    }

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getModel() {
        return this.model;
    }

    public void setModel(String model) {
        this.model = model;
    }

    public String getPricingPlanCode() {
        return this.pricingPlanCode;
    }

    public void setPricingPlanCode(String pricingPlanCode) {
        this.pricingPlanCode = pricingPlanCode;
    }

    public Boolean getReady() {
        return this.ready;
    }

    public void setReady(Boolean ready) {
        this.ready = ready;
    }

    public String getResourceCode() {
        return this.resourceCode;
    }

    public void setResourceCode(String resourceCode) {
        this.resourceCode = resourceCode;
    }

    public List<UpstreamRouteExplainCandidate> getSelectedCandidates() {
        return this.selectedCandidates;
    }

    public void setSelectedCandidates(List<UpstreamRouteExplainCandidate> selectedCandidates) {
        this.selectedCandidates = selectedCandidates;
    }

    public String getSource() {
        return this.source;
    }

    public void setSource(String source) {
        this.source = source;
    }

    public List<UpstreamRouteExplainIssue> getWarnings() {
        return this.warnings;
    }

    public void setWarnings(List<UpstreamRouteExplainIssue> warnings) {
        this.warnings = warnings;
    }
}
