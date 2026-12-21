package com.sdkwork.cloudrouter.open.model;


public class ElevenLabsVoiceAddResponse {
    private Boolean requiresVerification;
    private String voiceId;

    public Boolean getRequiresVerification() {
        return this.requiresVerification;
    }

    public void setRequiresVerification(Boolean requiresVerification) {
        this.requiresVerification = requiresVerification;
    }

    public String getVoiceId() {
        return this.voiceId;
    }

    public void setVoiceId(String voiceId) {
        this.voiceId = voiceId;
    }
}
