package com.sdkwork.cloudrouter.backend.model;


public class AiCollectionCategoryCreateRequest {
    private String categoryCode;
    private String collectionKind;
    private String description;
    private String iconRef;
    private String name;
    private String parentId;
    private Integer sortOrder;
    private String status;

    public String getCategoryCode() {
        return this.categoryCode;
    }

    public void setCategoryCode(String categoryCode) {
        this.categoryCode = categoryCode;
    }

    public String getCollectionKind() {
        return this.collectionKind;
    }

    public void setCollectionKind(String collectionKind) {
        this.collectionKind = collectionKind;
    }

    public String getDescription() {
        return this.description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getIconRef() {
        return this.iconRef;
    }

    public void setIconRef(String iconRef) {
        this.iconRef = iconRef;
    }

    public String getName() {
        return this.name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getParentId() {
        return this.parentId;
    }

    public void setParentId(String parentId) {
        this.parentId = parentId;
    }

    public Integer getSortOrder() {
        return this.sortOrder;
    }

    public void setSortOrder(Integer sortOrder) {
        this.sortOrder = sortOrder;
    }

    public String getStatus() {
        return this.status;
    }

    public void setStatus(String status) {
        this.status = status;
    }
}
