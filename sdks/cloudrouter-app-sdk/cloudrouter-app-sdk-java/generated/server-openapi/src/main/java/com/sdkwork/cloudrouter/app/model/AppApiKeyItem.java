package com.sdkwork.cloudrouter.app.model;

import java.util.List;
import java.util.Map;

public class AppApiKeyItem {
    private String accountGroup;
    private String accountGroupName;
    private List<String> accountGroups;
    private String created;
    private Boolean defaultForRuntime;
    private String expires;
    private List<Map<String, Object>> groupBindings;
    private String id;
    private String ipLimit;
    private String maskedKey;
    private List<String> modalities;
    private String name;
    private String quota;
    private String rate;
    private String rawKey;
    private String status;
    private String usedQuota;

    public String getAccountGroup() {
        return this.accountGroup;
    }

    public void setAccountGroup(String accountGroup) {
        this.accountGroup = accountGroup;
    }

    public String getAccountGroupName() {
        return this.accountGroupName;
    }

    public void setAccountGroupName(String accountGroupName) {
        this.accountGroupName = accountGroupName;
    }

    public List<String> getAccountGroups() {
        return this.accountGroups;
    }

    public void setAccountGroups(List<String> accountGroups) {
        this.accountGroups = accountGroups;
    }

    public String getCreated() {
        return this.created;
    }

    public void setCreated(String created) {
        this.created = created;
    }

    public Boolean getDefaultForRuntime() {
        return this.defaultForRuntime;
    }

    public void setDefaultForRuntime(Boolean defaultForRuntime) {
        this.defaultForRuntime = defaultForRuntime;
    }

    public String getExpires() {
        return this.expires;
    }

    public void setExpires(String expires) {
        this.expires = expires;
    }

    public List<Map<String, Object>> getGroupBindings() {
        return this.groupBindings;
    }

    public void setGroupBindings(List<Map<String, Object>> groupBindings) {
        this.groupBindings = groupBindings;
    }

    public String getId() {
        return this.id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getIpLimit() {
        return this.ipLimit;
    }

    public void setIpLimit(String ipLimit) {
        this.ipLimit = ipLimit;
    }

    public String getMaskedKey() {
        return this.maskedKey;
    }

    public void setMaskedKey(String maskedKey) {
        this.maskedKey = maskedKey;
    }

    public List<String> getModalities() {
        return this.modalities;
    }

    public void setModalities(List<String> modalities) {
        this.modalities = modalities;
    }

    public String getName() {
        return this.name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getQuota() {
        return this.quota;
    }

    public void setQuota(String quota) {
        this.quota = quota;
    }

    public String getRate() {
        return this.rate;
    }

    public void setRate(String rate) {
        this.rate = rate;
    }

    public String getRawKey() {
        return this.rawKey;
    }

    public void setRawKey(String rawKey) {
        this.rawKey = rawKey;
    }

    public String getStatus() {
        return this.status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getUsedQuota() {
        return this.usedQuota;
    }

    public void setUsedQuota(String usedQuota) {
        this.usedQuota = usedQuota;
    }
}
