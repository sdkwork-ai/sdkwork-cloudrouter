package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class DefaultUpstreamAccountsInitialization {
    private Integer accountsCreated;
    private Integer accountsSkipped;
    private Integer groupsCreated;
    private Integer groupsSkipped;
    private List<DefaultUpstreamAccountInitializationItem> items;
    private String locale;
    private Integer suppliersCreated;
    private Integer suppliersSkipped;
    private Integer suppliersTotal;
    private Integer suppliersUpdated;

    public Integer getAccountsCreated() {
        return this.accountsCreated;
    }

    public void setAccountsCreated(Integer accountsCreated) {
        this.accountsCreated = accountsCreated;
    }

    public Integer getAccountsSkipped() {
        return this.accountsSkipped;
    }

    public void setAccountsSkipped(Integer accountsSkipped) {
        this.accountsSkipped = accountsSkipped;
    }

    public Integer getGroupsCreated() {
        return this.groupsCreated;
    }

    public void setGroupsCreated(Integer groupsCreated) {
        this.groupsCreated = groupsCreated;
    }

    public Integer getGroupsSkipped() {
        return this.groupsSkipped;
    }

    public void setGroupsSkipped(Integer groupsSkipped) {
        this.groupsSkipped = groupsSkipped;
    }

    public List<DefaultUpstreamAccountInitializationItem> getItems() {
        return this.items;
    }

    public void setItems(List<DefaultUpstreamAccountInitializationItem> items) {
        this.items = items;
    }

    public String getLocale() {
        return this.locale;
    }

    public void setLocale(String locale) {
        this.locale = locale;
    }

    public Integer getSuppliersCreated() {
        return this.suppliersCreated;
    }

    public void setSuppliersCreated(Integer suppliersCreated) {
        this.suppliersCreated = suppliersCreated;
    }

    public Integer getSuppliersSkipped() {
        return this.suppliersSkipped;
    }

    public void setSuppliersSkipped(Integer suppliersSkipped) {
        this.suppliersSkipped = suppliersSkipped;
    }

    public Integer getSuppliersTotal() {
        return this.suppliersTotal;
    }

    public void setSuppliersTotal(Integer suppliersTotal) {
        this.suppliersTotal = suppliersTotal;
    }

    public Integer getSuppliersUpdated() {
        return this.suppliersUpdated;
    }

    public void setSuppliersUpdated(Integer suppliersUpdated) {
        this.suppliersUpdated = suppliersUpdated;
    }
}
