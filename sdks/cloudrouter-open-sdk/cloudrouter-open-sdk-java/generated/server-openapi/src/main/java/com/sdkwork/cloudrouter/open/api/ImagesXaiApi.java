package com.sdkwork.cloudrouter.open.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.sdkwork.cloudrouter.open.http.HttpClient;
import com.sdkwork.cloudrouter.open.model.*;
import java.util.List;
import java.util.Map;

public class ImagesXaiApi {
    private final HttpClient client;

    public ImagesXaiApi(HttpClient client) {
        this.client = client;
    }

    /** xAI Grok Imagine image edit */
    public XaiImageGenerationResponse createV1ImagesEdit(XaiImageEditRequest body) throws Exception {
        Object raw = client.post("/xai/v1/images/edits", body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<XaiImageGenerationResponse>() {});
    }

    /** xAI Grok Imagine image generation */
    public XaiImageGenerationResponse createV1ImagesGeneration(XaiImageGenerationRequest body) throws Exception {
        Object raw = client.post("/xai/v1/images/generations", body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<XaiImageGenerationResponse>() {});
    }




}
