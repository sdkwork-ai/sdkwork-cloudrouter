package com.sdkwork.cloudrouter.open.model;


public class OpenAiRechargeOptionsEnvelope {
    private Integer code;
    private OpenAiRechargeOptions data;
    private String traceId;

    public Integer getCode() {
        return this.code;
    }

    public void setCode(Integer code) {
        this.code = code;
    }

    public OpenAiRechargeOptions getData() {
        return this.data;
    }

    public void setData(OpenAiRechargeOptions data) {
        this.data = data;
    }

    public String getTraceId() {
        return this.traceId;
    }

    public void setTraceId(String traceId) {
        this.traceId = traceId;
    }
}
