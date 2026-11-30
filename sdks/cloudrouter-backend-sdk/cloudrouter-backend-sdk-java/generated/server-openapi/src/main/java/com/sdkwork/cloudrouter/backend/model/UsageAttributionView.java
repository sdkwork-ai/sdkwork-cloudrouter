package com.sdkwork.cloudrouter.backend.model;

import java.util.Map;

public class UsageAttributionView {
    private String tenantId;
    private String userId;
    private String authorizationOrganizationId;
    private String billingOrganizationId;
    private String applicationId;
    private String enterpriseOrderId;
    private String enterpriseOrderNo;
    private String seatId;
    private String seatNameSnapshot;
    private String seatAssignedAtEpochMillis;
    private String seatAllocationMethod;
    private String seatPolicyId;
    private String userNameSnapshot;
    private String authorizationOrganizationNameSnapshot;
    private String billingOrganizationNameSnapshot;
    private String status;
    private String seatStatus;
    private String reasonCode;
    private String resolvedAtEpochMillis;
    private String commerceOrderId;
    private String commerceSubscriptionId;
    private String commercePaymentId;
    private String billingWalletId;
    private Map<String, Object> snapshot;

    public String getTenantId() {
        return this.tenantId;
    }

    public void setTenantId(String tenantId) {
        this.tenantId = tenantId;
    }

    public String getUserId() {
        return this.userId;
    }

    public void setUserId(String userId) {
        this.userId = userId;
    }

    public String getAuthorizationOrganizationId() {
        return this.authorizationOrganizationId;
    }

    public void setAuthorizationOrganizationId(String authorizationOrganizationId) {
        this.authorizationOrganizationId = authorizationOrganizationId;
    }

    public String getBillingOrganizationId() {
        return this.billingOrganizationId;
    }

    public void setBillingOrganizationId(String billingOrganizationId) {
        this.billingOrganizationId = billingOrganizationId;
    }

    public String getApplicationId() {
        return this.applicationId;
    }

    public void setApplicationId(String applicationId) {
        this.applicationId = applicationId;
    }

    public String getEnterpriseOrderId() {
        return this.enterpriseOrderId;
    }

    public void setEnterpriseOrderId(String enterpriseOrderId) {
        this.enterpriseOrderId = enterpriseOrderId;
    }

    public String getEnterpriseOrderNo() {
        return this.enterpriseOrderNo;
    }

    public void setEnterpriseOrderNo(String enterpriseOrderNo) {
        this.enterpriseOrderNo = enterpriseOrderNo;
    }

    public String getSeatId() {
        return this.seatId;
    }

    public void setSeatId(String seatId) {
        this.seatId = seatId;
    }

    public String getSeatNameSnapshot() {
        return this.seatNameSnapshot;
    }

    public void setSeatNameSnapshot(String seatNameSnapshot) {
        this.seatNameSnapshot = seatNameSnapshot;
    }

    public String getSeatAssignedAtEpochMillis() {
        return this.seatAssignedAtEpochMillis;
    }

    public void setSeatAssignedAtEpochMillis(String seatAssignedAtEpochMillis) {
        this.seatAssignedAtEpochMillis = seatAssignedAtEpochMillis;
    }

    public String getSeatAllocationMethod() {
        return this.seatAllocationMethod;
    }

    public void setSeatAllocationMethod(String seatAllocationMethod) {
        this.seatAllocationMethod = seatAllocationMethod;
    }

    public String getSeatPolicyId() {
        return this.seatPolicyId;
    }

    public void setSeatPolicyId(String seatPolicyId) {
        this.seatPolicyId = seatPolicyId;
    }

    public String getUserNameSnapshot() {
        return this.userNameSnapshot;
    }

    public void setUserNameSnapshot(String userNameSnapshot) {
        this.userNameSnapshot = userNameSnapshot;
    }

    public String getAuthorizationOrganizationNameSnapshot() {
        return this.authorizationOrganizationNameSnapshot;
    }

    public void setAuthorizationOrganizationNameSnapshot(String authorizationOrganizationNameSnapshot) {
        this.authorizationOrganizationNameSnapshot = authorizationOrganizationNameSnapshot;
    }

    public String getBillingOrganizationNameSnapshot() {
        return this.billingOrganizationNameSnapshot;
    }

    public void setBillingOrganizationNameSnapshot(String billingOrganizationNameSnapshot) {
        this.billingOrganizationNameSnapshot = billingOrganizationNameSnapshot;
    }

    public String getStatus() {
        return this.status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getSeatStatus() {
        return this.seatStatus;
    }

    public void setSeatStatus(String seatStatus) {
        this.seatStatus = seatStatus;
    }

    public String getReasonCode() {
        return this.reasonCode;
    }

    public void setReasonCode(String reasonCode) {
        this.reasonCode = reasonCode;
    }

    public String getResolvedAtEpochMillis() {
        return this.resolvedAtEpochMillis;
    }

    public void setResolvedAtEpochMillis(String resolvedAtEpochMillis) {
        this.resolvedAtEpochMillis = resolvedAtEpochMillis;
    }

    public String getCommerceOrderId() {
        return this.commerceOrderId;
    }

    public void setCommerceOrderId(String commerceOrderId) {
        this.commerceOrderId = commerceOrderId;
    }

    public String getCommerceSubscriptionId() {
        return this.commerceSubscriptionId;
    }

    public void setCommerceSubscriptionId(String commerceSubscriptionId) {
        this.commerceSubscriptionId = commerceSubscriptionId;
    }

    public String getCommercePaymentId() {
        return this.commercePaymentId;
    }

    public void setCommercePaymentId(String commercePaymentId) {
        this.commercePaymentId = commercePaymentId;
    }

    public String getBillingWalletId() {
        return this.billingWalletId;
    }

    public void setBillingWalletId(String billingWalletId) {
        this.billingWalletId = billingWalletId;
    }

    public Map<String, Object> getSnapshot() {
        return this.snapshot;
    }

    public void setSnapshot(Map<String, Object> snapshot) {
        this.snapshot = snapshot;
    }
}
