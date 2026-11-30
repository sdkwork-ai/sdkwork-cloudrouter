package com.sdkwork.cloudrouter.backend.model;


public class IpLimitRuleItem {
    private String blockDuration;
    private String id;
    private Double rpm;
    private Double rps;
    private String ruleName;
    private String status;
    private String targetIp;

    public String getBlockDuration() {
        return this.blockDuration;
    }

    public void setBlockDuration(String blockDuration) {
        this.blockDuration = blockDuration;
    }

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public Double getRpm() {
        return this.rpm;
    }

    public void setRpm(Double rpm) {
        this.rpm = rpm;
    }

    public Double getRps() {
        return this.rps;
    }

    public void setRps(Double rps) {
        this.rps = rps;
    }

    public String getRuleName() {
        return this.ruleName;
    }

    public void setRuleName(String ruleName) {
        this.ruleName = ruleName;
    }

    public String getStatus() {
        return this.status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getTargetIp() {
        return this.targetIp;
    }

    public void setTargetIp(String targetIp) {
        this.targetIp = targetIp;
    }
}
