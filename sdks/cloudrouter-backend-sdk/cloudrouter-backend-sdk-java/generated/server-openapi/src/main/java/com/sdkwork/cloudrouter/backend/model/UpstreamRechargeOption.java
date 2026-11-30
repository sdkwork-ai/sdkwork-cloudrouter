package com.sdkwork.cloudrouter.backend.model;


public class UpstreamRechargeOption {
    private Integer bonusPoints;
    private String currencyCode;
    private Integer grantAmount;
    private String label;
    private String packageId;
    private Integer points;
    private String priceAmount;
    private Boolean recommended;

    public Integer getBonusPoints() {
        return this.bonusPoints;
    }

    public void setBonusPoints(Integer bonusPoints) {
        this.bonusPoints = bonusPoints;
    }

    public String getCurrencyCode() {
        return this.currencyCode;
    }

    public void setCurrencyCode(String currencyCode) {
        this.currencyCode = currencyCode;
    }

    public Integer getGrantAmount() {
        return this.grantAmount;
    }

    public void setGrantAmount(Integer grantAmount) {
        this.grantAmount = grantAmount;
    }

    public String getLabel() {
        return this.label;
    }

    public void setLabel(String label) {
        this.label = label;
    }

    public String getPackageId() {
        return this.packageId;
    }

    public void setPackageId(String packageId) {
        this.packageId = packageId;
    }

    public Integer getPoints() {
        return this.points;
    }

    public void setPoints(Integer points) {
        this.points = points;
    }

    public String getPriceAmount() {
        return this.priceAmount;
    }

    public void setPriceAmount(String priceAmount) {
        this.priceAmount = priceAmount;
    }

    public Boolean getRecommended() {
        return this.recommended;
    }

    public void setRecommended(Boolean recommended) {
        this.recommended = recommended;
    }
}
