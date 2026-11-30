package com.sdkwork.cloudrouter.backend.model;


public class AdminReferralStrategy {
    private String description;
    private String endsAt;
    private String id;
    private String maxRewardsPerInviter;
    private String name;
    private String rewardTarget;
    private String rewardType;
    private String rewardValue;
    private String startsAt;
    private String status;
    private String triggerEvent;
    private String updatedAt;

    public String getDescription() {
        return this.description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getEndsAt() {
        return this.endsAt;
    }

    public void setEndsAt(String endsAt) {
        this.endsAt = endsAt;
    }

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getMaxRewardsPerInviter() {
        return this.maxRewardsPerInviter;
    }

    public void setMaxRewardsPerInviter(String maxRewardsPerInviter) {
        this.maxRewardsPerInviter = maxRewardsPerInviter;
    }

    public String getName() {
        return this.name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getRewardTarget() {
        return this.rewardTarget;
    }

    public void setRewardTarget(String rewardTarget) {
        this.rewardTarget = rewardTarget;
    }

    public String getRewardType() {
        return this.rewardType;
    }

    public void setRewardType(String rewardType) {
        this.rewardType = rewardType;
    }

    public String getRewardValue() {
        return this.rewardValue;
    }

    public void setRewardValue(String rewardValue) {
        this.rewardValue = rewardValue;
    }

    public String getStartsAt() {
        return this.startsAt;
    }

    public void setStartsAt(String startsAt) {
        this.startsAt = startsAt;
    }

    public String getStatus() {
        return this.status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getTriggerEvent() {
        return this.triggerEvent;
    }

    public void setTriggerEvent(String triggerEvent) {
        this.triggerEvent = triggerEvent;
    }

    public String getUpdatedAt() {
        return this.updatedAt;
    }

    public void setUpdatedAt(String updatedAt) {
        this.updatedAt = updatedAt;
    }
}
