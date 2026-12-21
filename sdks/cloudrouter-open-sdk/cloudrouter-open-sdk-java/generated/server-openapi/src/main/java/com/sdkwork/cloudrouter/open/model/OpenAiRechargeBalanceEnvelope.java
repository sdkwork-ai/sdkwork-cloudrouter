package com.sdkwork.cloudrouter.open.model;


public class OpenAiRechargeBalanceEnvelope {
    private Integer code;
    private OpenAiRechargeBalance data;
    private String traceId;

    public Integer getCode() {
        return this.code;
    }

    public void setCode(Integer code) {
        this.code = code;
    }

    public OpenAiRechargeBalance getData() {
        return this.data;
    }

    public void setData(OpenAiRechargeBalance data) {
        this.data = data;
    }

    public String getTraceId() {
        return this.traceId;
    }

    public void setTraceId(String traceId) {
        this.traceId = traceId;
    }
}
