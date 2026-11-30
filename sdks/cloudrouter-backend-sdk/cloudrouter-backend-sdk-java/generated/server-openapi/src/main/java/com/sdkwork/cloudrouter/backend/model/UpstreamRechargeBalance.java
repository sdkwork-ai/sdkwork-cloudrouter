package com.sdkwork.cloudrouter.backend.model;


public class UpstreamRechargeBalance {
    private String amount;
    private String checkedAt;
    private String currencyCode;
    private String frozen;
    private String unit;

    public String getAmount() {
        return this.amount;
    }

    public void setAmount(String amount) {
        this.amount = amount;
    }

    public String getCheckedAt() {
        return this.checkedAt;
    }

    public void setCheckedAt(String checkedAt) {
        this.checkedAt = checkedAt;
    }

    public String getCurrencyCode() {
        return this.currencyCode;
    }

    public void setCurrencyCode(String currencyCode) {
        this.currencyCode = currencyCode;
    }

    public String getFrozen() {
        return this.frozen;
    }

    public void setFrozen(String frozen) {
        this.frozen = frozen;
    }

    public String getUnit() {
        return this.unit;
    }

    public void setUnit(String unit) {
        this.unit = unit;
    }
}
