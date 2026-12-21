package com.sdkwork.cloudrouter.open.model;


public class OpenAiModelGroup {
    private String code;
    private Boolean defaultForModel;
    private String id;
    private String name;
    private String saleMultiplier;

    public String getCode() {
        return this.code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public Boolean getDefaultForModel() {
        return this.defaultForModel;
    }

    public void setDefaultForModel(Boolean defaultForModel) {
        this.defaultForModel = defaultForModel;
    }

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getName() {
        return this.name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getSaleMultiplier() {
        return this.saleMultiplier;
    }

    public void setSaleMultiplier(String saleMultiplier) {
        this.saleMultiplier = saleMultiplier;
    }
}
