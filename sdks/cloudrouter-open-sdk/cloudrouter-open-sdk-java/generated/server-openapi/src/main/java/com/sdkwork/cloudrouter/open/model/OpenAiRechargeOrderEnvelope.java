package com.sdkwork.cloudrouter.open.model;


public class OpenAiRechargeOrderEnvelope {
    private Integer code;
    private OpenAiRechargeOrder data;
    private String traceId;

    public Integer getCode() {
        return this.code;
    }

    public void setCode(Integer code) {
        this.code = code;
    }

    public OpenAiRechargeOrder getData() {
        return this.data;
    }

    public void setData(OpenAiRechargeOrder data) {
        this.data = data;
    }

    public String getTraceId() {
        return this.traceId;
    }

    public void setTraceId(String traceId) {
        this.traceId = traceId;
    }
}
