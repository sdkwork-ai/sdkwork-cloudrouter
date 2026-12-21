package com.sdkwork.cloudrouter.open.model;


public class ByteDanceTtsErrorEnvelope {
    private Integer code;
    private String message;
    private String reqid;

    public Integer getCode() {
        return this.code;
    }

    public void setCode(Integer code) {
        this.code = code;
    }

    public String getMessage() {
        return this.message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public String getReqid() {
        return this.reqid;
    }

    public void setReqid(String reqid) {
        this.reqid = reqid;
    }
}
