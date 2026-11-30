package com.sdkwork.cloudrouter.backend.model;


public class AdminStorageDefaultBucketUpdateRequest {
    private String bucketId;
    private String reason;

    public String getBucketId() {
        return this.bucketId;
    }

    public void setBucketId(String bucketId) {
        this.bucketId = bucketId;
    }

    public String getReason() {
        return this.reason;
    }

    public void setReason(String reason) {
        this.reason = reason;
    }
}
