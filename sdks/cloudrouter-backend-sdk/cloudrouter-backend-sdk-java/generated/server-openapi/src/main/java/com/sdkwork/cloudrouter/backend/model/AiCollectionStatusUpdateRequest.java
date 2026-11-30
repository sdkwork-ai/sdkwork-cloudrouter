package com.sdkwork.cloudrouter.backend.model;


public class AiCollectionStatusUpdateRequest {
    private String notes;
    private String publishStatus;

    public String getNotes() {
        return this.notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public String getPublishStatus() {
        return this.publishStatus;
    }

    public void setPublishStatus(String publishStatus) {
        this.publishStatus = publishStatus;
    }
}
