package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class AiCollectionCreateRequest {
    private String categoryId;
    private String collectionKey;
    private String collectionKind;
    private String coverRef;
    private String description;
    private Boolean featured;
    private String iconRef;
    private List<AiCollectionItemInput> items;
    private String name;
    private List<String> screenshotRefs;
    private Integer sortOrder;
    private String summary;
    private List<String> tags;
    private String visibility;

    public String getCategoryId() {
        return this.categoryId;
    }

    public void setCategoryId(String categoryId) {
        this.categoryId = categoryId;
    }

    public String getCollectionKey() {
        return this.collectionKey;
    }

    public void setCollectionKey(String collectionKey) {
        this.collectionKey = collectionKey;
    }

    public String getCollectionKind() {
        return this.collectionKind;
    }

    public void setCollectionKind(String collectionKind) {
        this.collectionKind = collectionKind;
    }

    public String getCoverRef() {
        return this.coverRef;
    }

    public void setCoverRef(String coverRef) {
        this.coverRef = coverRef;
    }

    public String getDescription() {
        return this.description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public Boolean getFeatured() {
        return this.featured;
    }

    public void setFeatured(Boolean featured) {
        this.featured = featured;
    }

    public String getIconRef() {
        return this.iconRef;
    }

    public void setIconRef(String iconRef) {
        this.iconRef = iconRef;
    }

    public List<AiCollectionItemInput> getItems() {
        return this.items;
    }

    public void setItems(List<AiCollectionItemInput> items) {
        this.items = items;
    }

    public String getName() {
        return this.name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public List<String> getScreenshotRefs() {
        return this.screenshotRefs;
    }

    public void setScreenshotRefs(List<String> screenshotRefs) {
        this.screenshotRefs = screenshotRefs;
    }

    public Integer getSortOrder() {
        return this.sortOrder;
    }

    public void setSortOrder(Integer sortOrder) {
        this.sortOrder = sortOrder;
    }

    public String getSummary() {
        return this.summary;
    }

    public void setSummary(String summary) {
        this.summary = summary;
    }

    public List<String> getTags() {
        return this.tags;
    }

    public void setTags(List<String> tags) {
        this.tags = tags;
    }

    public String getVisibility() {
        return this.visibility;
    }

    public void setVisibility(String visibility) {
        this.visibility = visibility;
    }
}
