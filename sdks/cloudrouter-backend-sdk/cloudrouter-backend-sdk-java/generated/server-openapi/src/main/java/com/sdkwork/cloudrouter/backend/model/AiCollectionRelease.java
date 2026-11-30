package com.sdkwork.cloudrouter.backend.model;


public class AiCollectionRelease {
    private String createdAt;
    private String id;
    private String itemCount;
    private String name;
    private String notes;
    private String publishedAt;
    private String publishedBy;
    private Integer releaseNo;
    private String releaseStatus;

    public String getCreatedAt() {
        return this.createdAt;
    }

    public void setCreatedAt(String createdAt) {
        this.createdAt = createdAt;
    }

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getItemCount() {
        return this.itemCount;
    }

    public void setItemCount(String itemCount) {
        this.itemCount = itemCount;
    }

    public String getName() {
        return this.name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getNotes() {
        return this.notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public String getPublishedAt() {
        return this.publishedAt;
    }

    public void setPublishedAt(String publishedAt) {
        this.publishedAt = publishedAt;
    }

    public String getPublishedBy() {
        return this.publishedBy;
    }

    public void setPublishedBy(String publishedBy) {
        this.publishedBy = publishedBy;
    }

    public Integer getReleaseNo() {
        return this.releaseNo;
    }

    public void setReleaseNo(Integer releaseNo) {
        this.releaseNo = releaseNo;
    }

    public String getReleaseStatus() {
        return this.releaseStatus;
    }

    public void setReleaseStatus(String releaseStatus) {
        this.releaseStatus = releaseStatus;
    }
}
