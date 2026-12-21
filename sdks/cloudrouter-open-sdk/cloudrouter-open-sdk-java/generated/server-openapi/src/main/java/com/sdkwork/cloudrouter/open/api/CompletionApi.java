package com.sdkwork.cloudrouter.open.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.sdkwork.cloudrouter.open.http.HttpClient;
import com.sdkwork.cloudrouter.open.model.*;
import java.util.List;
import java.util.Map;

public class CompletionApi {
    private final HttpClient client;

    public CompletionApi(HttpClient client) {
        this.client = client;
    }

    /** Create completion */
    public byte[] create(OpenAiCompletionCreateRequest body) throws Exception {
        return client.requestBytes("POST", ApiPaths.aiPath("/completions"), body, null, null, "application/json", false, false);
    }




}
