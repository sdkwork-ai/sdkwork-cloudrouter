package com.sdkwork.cloudrouter.backend.model;

import java.util.List;

public class UpstreamSupplierRechargeOverview {
    private String accountCode;
    private String accountId;
    private String agreement;
    private UpstreamRechargeBalance balance;
    private String currencyCode;
    private Boolean customAmountSupported;
    private String id;
    private String maxAmount;
    private String minAmount;
    private List<UpstreamRechargeOption> options;
    private String pointsUnit;
    private String refreshedAt;
    private String supplierId;
    private String supplierName;
    private String supplierType;

    public String getAccountCode() {
        return this.accountCode;
    }

    public void setAccountCode(String accountCode) {
        this.accountCode = accountCode;
    }

    public String getAccountId() {
        return this.accountId;
    }

    public void setAccountId(String accountId) {
        this.accountId = accountId;
    }

    public String getAgreement() {
        return this.agreement;
    }

    public void setAgreement(String agreement) {
        this.agreement = agreement;
    }

    public UpstreamRechargeBalance getBalance() {
        return this.balance;
    }

    public void setBalance(UpstreamRechargeBalance balance) {
        this.balance = balance;
    }

    public String getCurrencyCode() {
        return this.currencyCode;
    }

    public void setCurrencyCode(String currencyCode) {
        this.currencyCode = currencyCode;
    }

    public Boolean getCustomAmountSupported() {
        return this.customAmountSupported;
    }

    public void setCustomAmountSupported(Boolean customAmountSupported) {
        this.customAmountSupported = customAmountSupported;
    }

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getMaxAmount() {
        return this.maxAmount;
    }

    public void setMaxAmount(String maxAmount) {
        this.maxAmount = maxAmount;
    }

    public String getMinAmount() {
        return this.minAmount;
    }

    public void setMinAmount(String minAmount) {
        this.minAmount = minAmount;
    }

    public List<UpstreamRechargeOption> getOptions() {
        return this.options;
    }

    public void setOptions(List<UpstreamRechargeOption> options) {
        this.options = options;
    }

    public String getPointsUnit() {
        return this.pointsUnit;
    }

    public void setPointsUnit(String pointsUnit) {
        this.pointsUnit = pointsUnit;
    }

    public String getRefreshedAt() {
        return this.refreshedAt;
    }

    public void setRefreshedAt(String refreshedAt) {
        this.refreshedAt = refreshedAt;
    }

    public String getSupplierId() {
        return this.supplierId;
    }

    public void setSupplierId(String supplierId) {
        this.supplierId = supplierId;
    }

    public String getSupplierName() {
        return this.supplierName;
    }

    public void setSupplierName(String supplierName) {
        this.supplierName = supplierName;
    }

    public String getSupplierType() {
        return this.supplierType;
    }

    public void setSupplierType(String supplierType) {
        this.supplierType = supplierType;
    }
}
