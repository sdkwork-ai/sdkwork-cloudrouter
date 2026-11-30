package com.sdkwork.cloudrouter.backend.model;


public class AdminTokenLimitCreateRequest {
    private Double burst;
    private String keyPrefix;
    private Double rpd;
    private Double rps;
    private String user;

    public Double getBurst() {
        return this.burst;
    }

    public void setBurst(Double burst) {
        this.burst = burst;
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

    public String getUser() {
        return this.user;
    }

    public void setUser(String user) {
        this.user = user;
    }
}
