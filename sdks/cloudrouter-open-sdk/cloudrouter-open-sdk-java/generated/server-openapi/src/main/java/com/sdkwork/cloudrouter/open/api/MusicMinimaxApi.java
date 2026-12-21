package com.sdkwork.cloudrouter.open.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.sdkwork.cloudrouter.open.http.HttpClient;
import com.sdkwork.cloudrouter.open.model.*;
import java.util.List;
import java.util.Map;

public class MusicMinimaxApi {
    private final HttpClient client;

    public MusicMinimaxApi(HttpClient client) {
        this.client = client;
    }

    /** Minimax create music generation */
    public byte[] createV1MusicGeneration(MiniMaxMusicGenerationRequest body) throws Exception {
        return client.requestBytes("POST", "/minimax/v1/music_generation", body, null, null, "application/json", false, false);
    }




}
