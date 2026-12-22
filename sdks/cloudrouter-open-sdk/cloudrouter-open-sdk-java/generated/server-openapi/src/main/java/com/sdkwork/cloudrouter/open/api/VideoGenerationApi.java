package com.sdkwork.cloudrouter.open.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.sdkwork.cloudrouter.open.http.HttpClient;
import com.sdkwork.cloudrouter.open.model.*;
import java.util.List;
import java.util.Map;

public class VideoGenerationApi {
    private final HttpClient client;

    public VideoGenerationApi(HttpClient client) {
        this.client = client;
    }

    /** MiniMax video generation */
    public MinimaxVideoGenerationTask createVideoGeneration(MinimaxVideoGenerationRequest body) throws Exception {
        Object raw = client.post(ApiPaths.aiPath("/video_generation"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<MinimaxVideoGenerationTask>() {});
    }




}
