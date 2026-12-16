package com.sdkwork.cloudrouter.app.model;

import java.util.List;
import java.util.Map;

public class CreateApiKeyRequest {
    private String accountGroup;
    private List<String> accountGroups;
    private Map<String, Object> chain;
    private Boolean defaultForRuntime;
    private String expires;
    private List<Map<String, Object>> groupRoutingPolicies;
    private String ipLimit;
    private Boolean isUnlimitedQuota;
    private List<String> modalities;
    private String name;
    private String quota;

    public String getAccountGroup() {
        return this.accountGroup;
    }

    public void setAccountGroup(String accountGroup) {
        this.accountGroup = accountGroup;
    }

    public List<String> getAccountGroups() {
        return this.accountGroups;
    }

    public void setAccountGroups(List<String> accountGroups) {
        this.accountGroups = accountGroups;
    }

    public Map<String, Object> getChain() {
        return this.chain;
    }

    public void setChain(Map<String, Object> chain) {
        this.chain = chain;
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

    public List<Map<String, Object>> getGroupRoutingPolicies() {
        return this.groupRoutingPolicies;
    }

    public void setGroupRoutingPolicies(List<Map<String, Object>> groupRoutingPolicies) {
        this.groupRoutingPolicies = groupRoutingPolicies;
    }

    public String getIpLimit() {
        return this.ipLimit;
    }

    public void setIpLimit(String ipLimit) {
        this.ipLimit = ipLimit;
    }

    public Boolean getIsUnlimitedQuota() {
        return this.isUnlimitedQuota;
    }

    public void setIsUnlimitedQuota(Boolean isUnlimitedQuota) {
        this.isUnlimitedQuota = isUnlimitedQuota;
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
}
