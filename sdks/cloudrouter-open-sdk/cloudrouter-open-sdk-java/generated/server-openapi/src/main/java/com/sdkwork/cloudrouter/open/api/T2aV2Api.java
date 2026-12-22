package com.sdkwork.cloudrouter.open.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.sdkwork.cloudrouter.open.http.HttpClient;
import com.sdkwork.cloudrouter.open.model.*;
import java.util.List;
import java.util.Map;

public class T2aV2Api {
    private final HttpClient client;

    public T2aV2Api(HttpClient client) {
        this.client = client;
    }

    /** MiniMax speech synthesis */
    public MinimaxTextToSpeechResponse createT2aV(MinimaxTextToSpeechRequest body) throws Exception {
        Object raw = client.post(ApiPaths.aiPath("/t2a_v2"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<MinimaxTextToSpeechResponse>() {});
    }




}
