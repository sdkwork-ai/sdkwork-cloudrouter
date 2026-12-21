package com.sdkwork.cloudrouter.open.model;

import java.util.List;
import java.util.Map;

public class ElevenLabsVoiceAddRequest {
    private String description;
    private List<byte[]> files;
    private Map<String, String> labels;
    private String name;
    private Boolean removeBackgroundNoise;

    public String getDescription() {
        return this.description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public List<byte[]> getFiles() {
        return this.files;
    }

    public void setFiles(List<byte[]> files) {
        this.files = files;
    }

    public Map<String, String> getLabels() {
        return this.labels;
    }

    public void setLabels(Map<String, String> labels) {
        this.labels = labels;
    }

    public String getName() {
        return this.name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public Boolean getRemoveBackgroundNoise() {
        return this.removeBackgroundNoise;
    }

    public void setRemoveBackgroundNoise(Boolean removeBackgroundNoise) {
        this.removeBackgroundNoise = removeBackgroundNoise;
    }
}
