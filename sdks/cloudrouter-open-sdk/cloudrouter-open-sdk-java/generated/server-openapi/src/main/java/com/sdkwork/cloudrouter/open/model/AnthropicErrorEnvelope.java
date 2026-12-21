package com.sdkwork.cloudrouter.open.model;

import java.util.Map;

public class AnthropicErrorEnvelope {
    private Map<String, String> error;
    private String requestId;
    private String type;

    public Map<String, String> getError() {
        return this.error;
    }

    public void setError(Map<String, String> error) {
        this.error = error;
    }

    public String getRequestId() {
        return this.requestId;
    }

    public void setRequestId(String requestId) {
        this.requestId = requestId;
    }

    public String getType() {
        return this.type;
    }

    public void setType(String type) {
        this.type = type;
    }
}
