package com.sdkwork.cloudrouter.open.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.sdkwork.cloudrouter.open.http.HttpClient;
import com.sdkwork.cloudrouter.open.model.*;
import java.util.List;
import java.util.Map;

public class ModerationsApi {
    private final HttpClient client;

    public ModerationsApi(HttpClient client) {
        this.client = client;
    }

    /** Create moderation */
    public byte[] create(OpenAiModerationCreateRequest body) throws Exception {
        return client.requestBytes("POST", ApiPaths.aiPath("/moderations"), body, null, null, "application/json", false, false);
    }




}
