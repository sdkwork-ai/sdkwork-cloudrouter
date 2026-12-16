package com.sdkwork.cloudrouter.backend.model;

import java.util.Map;

public class CreateUpstreamAccountGroupTagRequest {
    private String colorToken;
    private Map<String, String> labelI18n;
    private Integer sortOrder;
    private Integer status;
    private String tagCode;

    public String getColorToken() {
        return this.colorToken;
    }

    public void setColorToken(String colorToken) {
        this.colorToken = colorToken;
    }

    public Map<String, String> getLabelI18n() {
        return this.labelI18n;
    }

    public void setLabelI18n(Map<String, String> labelI18n) {
        this.labelI18n = labelI18n;
    }

    public Integer getSortOrder() {
        return this.sortOrder;
    }

    public void setSortOrder(Integer sortOrder) {
        this.sortOrder = sortOrder;
    }

    public Integer getStatus() {
        return this.status;
    }

    public void setStatus(Integer status) {
        this.status = status;
    }

    public String getTagCode() {
        return this.tagCode;
    }

    public void setTagCode(String tagCode) {
        this.tagCode = tagCode;
    }
}
