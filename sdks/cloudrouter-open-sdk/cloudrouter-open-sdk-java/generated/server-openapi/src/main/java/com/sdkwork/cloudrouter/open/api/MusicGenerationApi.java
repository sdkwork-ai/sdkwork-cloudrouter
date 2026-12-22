package com.sdkwork.cloudrouter.open.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.sdkwork.cloudrouter.open.http.HttpClient;
import com.sdkwork.cloudrouter.open.model.*;
import java.util.List;
import java.util.Map;

public class MusicGenerationApi {
    private final HttpClient client;

    public MusicGenerationApi(HttpClient client) {
        this.client = client;
    }

    /** Minimax create music generation */
    public MiniMaxMusicGenerationResponse createMusicGeneration(MiniMaxMusicGenerationRequest body) throws Exception {
        Object raw = client.post(ApiPaths.aiPath("/music_generation"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<MiniMaxMusicGenerationResponse>() {});
    }




}
