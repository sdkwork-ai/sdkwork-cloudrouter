package com.sdkwork.cloudrouter.open.model;

import java.util.List;

public class OpenAiRechargeOptions {
    private String agreement;
    private String currencyCode;
    private Boolean customAmountSupported;
    private List<OpenAiRechargeOption> items;
    private String maxAmount;
    private String minAmount;
    private String pointsUnit;

    public String getAgreement() {
        return this.agreement;
    }

    public void setAgreement(String agreement) {
        this.agreement = agreement;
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

    public List<OpenAiRechargeOption> getItems() {
        return this.items;
    }

    public void setItems(List<OpenAiRechargeOption> items) {
        this.items = items;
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

    public String getPointsUnit() {
        return this.pointsUnit;
    }

    public void setPointsUnit(String pointsUnit) {
        this.pointsUnit = pointsUnit;
    }
}
