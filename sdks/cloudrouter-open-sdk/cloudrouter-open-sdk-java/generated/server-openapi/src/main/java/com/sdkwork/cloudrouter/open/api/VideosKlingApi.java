package com.sdkwork.cloudrouter.open.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.sdkwork.cloudrouter.open.http.HttpClient;
import com.sdkwork.cloudrouter.open.model.*;
import java.util.List;
import java.util.Map;

public class VideosKlingApi {
    private final HttpClient client;

    public VideosKlingApi(HttpClient client) {
        this.client = client;
    }

    /** Kling create motion control video */
    public KlingVideoGenerationTask createKling(KlingMotionControlRequest body) throws Exception {
        Object raw = client.post("/motion-control/kling-2.6", body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<KlingVideoGenerationTask>() {});
    }




}
