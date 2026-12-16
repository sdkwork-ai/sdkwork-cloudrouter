package com.sdkwork.cloudrouter.backend.model;

import java.util.List;
import java.util.Map;

public class AdminAuthSettingsResponse {
    private Map<String, Object> accountScopePolicy;
    private AdminAuthInviteCodePolicy inviteCodePolicy;
    private String leftRailMode;
    private List<String> loginMethods;
    private Boolean oauthLoginEnabled;
    private List<String> oauthProviders;
    private String oauthRegion;
    private Boolean qrLoginEnabled;
    private String qrLoginType;
    private List<String> recoveryMethods;
    private List<String> registerMethods;
    private Integer sessionTtlDays;
    private Integer sessionTtlDaysMax;
    private Map<String, String> verificationPolicy;
    private Map<String, String> wechat;

    public Map<String, Object> getAccountScopePolicy() {
        return this.accountScopePolicy;
    }

    public void setAccountScopePolicy(Map<String, Object> accountScopePolicy) {
        this.accountScopePolicy = accountScopePolicy;
    }

    public AdminAuthInviteCodePolicy getInviteCodePolicy() {
        return this.inviteCodePolicy;
    }

    public void setInviteCodePolicy(AdminAuthInviteCodePolicy inviteCodePolicy) {
        this.inviteCodePolicy = inviteCodePolicy;
    }

    public String getLeftRailMode() {
        return this.leftRailMode;
    }

    public void setLeftRailMode(String leftRailMode) {
        this.leftRailMode = leftRailMode;
    }

    public List<String> getLoginMethods() {
        return this.loginMethods;
    }

    public void setLoginMethods(List<String> loginMethods) {
        this.loginMethods = loginMethods;
    }

    public Boolean getOauthLoginEnabled() {
        return this.oauthLoginEnabled;
    }

    public void setOauthLoginEnabled(Boolean oauthLoginEnabled) {
        this.oauthLoginEnabled = oauthLoginEnabled;
    }

    public List<String> getOauthProviders() {
        return this.oauthProviders;
    }

    public void setOauthProviders(List<String> oauthProviders) {
        this.oauthProviders = oauthProviders;
    }

    public String getOauthRegion() {
        return this.oauthRegion;
    }

    public void setOauthRegion(String oauthRegion) {
        this.oauthRegion = oauthRegion;
    }

    public Boolean getQrLoginEnabled() {
        return this.qrLoginEnabled;
    }

    public void setQrLoginEnabled(Boolean qrLoginEnabled) {
        this.qrLoginEnabled = qrLoginEnabled;
    }

    public String getQrLoginType() {
        return this.qrLoginType;
    }

    public void setQrLoginType(String qrLoginType) {
        this.qrLoginType = qrLoginType;
    }

    public List<String> getRecoveryMethods() {
        return this.recoveryMethods;
    }

    public void setRecoveryMethods(List<String> recoveryMethods) {
        this.recoveryMethods = recoveryMethods;
    }

    public List<String> getRegisterMethods() {
        return this.registerMethods;
    }

    public void setRegisterMethods(List<String> registerMethods) {
        this.registerMethods = registerMethods;
    }

    public Integer getSessionTtlDays() {
        return this.sessionTtlDays;
    }

    public void setSessionTtlDays(Integer sessionTtlDays) {
        this.sessionTtlDays = sessionTtlDays;
    }

    public Integer getSessionTtlDaysMax() {
        return this.sessionTtlDaysMax;
    }

    public void setSessionTtlDaysMax(Integer sessionTtlDaysMax) {
        this.sessionTtlDaysMax = sessionTtlDaysMax;
    }

    public Map<String, String> getVerificationPolicy() {
        return this.verificationPolicy;
    }

    public void setVerificationPolicy(Map<String, String> verificationPolicy) {
        this.verificationPolicy = verificationPolicy;
    }

    public Map<String, String> getWechat() {
        return this.wechat;
    }

    public void setWechat(Map<String, String> wechat) {
        this.wechat = wechat;
    }
}
