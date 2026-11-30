package com.sdkwork.cloudrouter.backend.model;


public class AdminModelLimitCreateRequest {
    private String accountGroup;
    private String model;
    private Double rpm;
    private String tpm;

    public String getAccountGroup() {
        return this.accountGroup;
    }

    public void setAccountGroup(String accountGroup) {
        this.accountGroup = accountGroup;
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

    public String getTpm() {
        return this.tpm;
    }

    public void setTpm(String tpm) {
        this.tpm = tpm;
    }
}
