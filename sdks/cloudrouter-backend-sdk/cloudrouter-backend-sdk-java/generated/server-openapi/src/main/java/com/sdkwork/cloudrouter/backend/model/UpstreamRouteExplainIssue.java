package com.sdkwork.cloudrouter.backend.model;


public class UpstreamRouteExplainIssue {
    private String code;
    private String message;
    private String severity;

    public String getCode() {
        return this.code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public String getMessage() {
        return this.message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public String getSeverity() {
        return this.severity;
    }

    public void setSeverity(String severity) {
        this.severity = severity;
    }
}
