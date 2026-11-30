package com.sdkwork.cloudrouter.backend.model;


public class TokenLimitRuleItem {
    private Double burst;
    private String id;
    private String keyPrefix;
    private Double rpd;
    private Double rps;
    private String status;
    private String user;

    public Double getBurst() {
        return this.burst;
    }

    public void setBurst(Double burst) {
        this.burst = burst;
    }

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getKeyPrefix() {
        return this.keyPrefix;
    }

    public void setKeyPrefix(String keyPrefix) {
        this.keyPrefix = keyPrefix;
    }

    public Double getRpd() {
        return this.rpd;
    }

    public void setRpd(Double rpd) {
        this.rpd = rpd;
    }

    public Double getRps() {
        return this.rps;
    }

    public void setRps(Double rps) {
        this.rps = rps;
    }

    public String getStatus() {
        return this.status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getUser() {
        return this.user;
    }

    public void setUser(String user) {
        this.user = user;
    }
}
