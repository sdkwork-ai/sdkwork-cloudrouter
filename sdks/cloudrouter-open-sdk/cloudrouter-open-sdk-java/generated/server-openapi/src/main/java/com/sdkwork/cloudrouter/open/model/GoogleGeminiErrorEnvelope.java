package com.sdkwork.cloudrouter.open.model;

import java.util.Map;

public class GoogleGeminiErrorEnvelope {
    private Map<String, String> error;

    public Map<String, String> getError() {
        return this.error;
    }

    public void setError(Map<String, String> error) {
        this.error = error;
    }
}
