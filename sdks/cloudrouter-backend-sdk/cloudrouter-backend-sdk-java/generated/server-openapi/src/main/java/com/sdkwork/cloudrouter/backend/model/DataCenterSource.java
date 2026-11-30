package com.sdkwork.cloudrouter.backend.model;


public class DataCenterSource {
    private String health;
    private String id;
    private String kind;
    private String lastTestedAt;
    private String name;
    private String tableCount;

    public String getHealth() {
        return this.health;
    }

    public void setHealth(String health) {
        this.health = health;
    }

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getKind() {
        return this.kind;
    }

    public void setKind(String kind) {
        this.kind = kind;
    }

    public String getLastTestedAt() {
        return this.lastTestedAt;
    }

    public void setLastTestedAt(String lastTestedAt) {
        this.lastTestedAt = lastTestedAt;
    }

    public String getName() {
        return this.name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getTableCount() {
        return this.tableCount;
    }

    public void setTableCount(String tableCount) {
        this.tableCount = tableCount;
    }
}
