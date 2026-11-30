package com.sdkwork.cloudrouter.backend.model;


public class AdminAuthInviteCodePolicyUpdateRequest {
    private Boolean loginRequired;
    private Boolean registerRequired;

    public Boolean getLoginRequired() {
        return this.loginRequired;
    }

    public void setLoginRequired(Boolean loginRequired) {
        this.loginRequired = loginRequired;
    }

    public Boolean getRegisterRequired() {
        return this.registerRequired;
    }

    public void setRegisterRequired(Boolean registerRequired) {
        this.registerRequired = registerRequired;
    }
}
