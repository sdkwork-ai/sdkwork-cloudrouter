package com.sdkwork.cloudrouter.backend.model;


public class ModelLimitRuleItem {
    private String accountGroup;
    private String accountGroupId;
    private String accountGroupName;
    private String id;
    private String model;
    private Double rpm;
    private String status;
    private Double tpm;

    public String getAccountGroup() {
        return this.accountGroup;
    }

    public void setAccountGroup(String accountGroup) {
        this.accountGroup = accountGroup;
    }

    public String getAccountGroupId() {
        return this.accountGroupId;
    }

    public void setAccountGroupId(String accountGroupId) {
        this.accountGroupId = accountGroupId;
    }

    public String getAccountGroupName() {
        return this.accountGroupName;
    }

    public void setAccountGroupName(String accountGroupName) {
        this.accountGroupName = accountGroupName;
    }

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getModel() {
        return this.model;
    }

    public void setModel(String model) {
        this.model = model;
    }

    public Double getRpm() {
        return this.rpm;
    }

    public void setRpm(Double rpm) {
        this.rpm = rpm;
    }

    public String getStatus() {
        return this.status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Double getTpm() {
        return this.tpm;
    }

    public void setTpm(Double tpm) {
        this.tpm = tpm;
    }
}
