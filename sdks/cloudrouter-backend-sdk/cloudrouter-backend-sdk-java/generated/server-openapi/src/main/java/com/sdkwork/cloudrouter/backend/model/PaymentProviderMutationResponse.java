package com.sdkwork.cloudrouter.backend.model;

import java.util.Map;

public class PaymentProviderMutationResponse {
    private Map<String, String> provider;

    public Map<String, String> getProvider() {
        return this.provider;
    }

    public void setProvider(Map<String, String> provider) {
        this.provider = provider;
    }
}
