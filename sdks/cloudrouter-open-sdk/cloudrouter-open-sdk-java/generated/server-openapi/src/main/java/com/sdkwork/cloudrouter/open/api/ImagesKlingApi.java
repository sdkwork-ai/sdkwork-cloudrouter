package com.sdkwork.cloudrouter.open.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.sdkwork.cloudrouter.open.http.HttpClient;
import com.sdkwork.cloudrouter.open.model.*;
import java.util.List;
import java.util.Map;

public class ImagesKlingApi {
    private final HttpClient client;

    public ImagesKlingApi(HttpClient client) {
        this.client = client;
    }

    /** Kling image generation */
    public KlingImageGenerationTask createV1ImagesGeneration(KlingImageGenerationRequest body) throws Exception {
        Object raw = client.post("/kling/v1/images/generations", body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<KlingImageGenerationTask>() {});
    }




}
