package com.sdkwork.cloudrouter.open.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.sdkwork.cloudrouter.open.http.HttpClient;
import com.sdkwork.cloudrouter.open.model.*;
import java.util.List;
import java.util.Map;

public class ImagesApi {
    private final HttpClient client;

    public ImagesApi(HttpClient client) {
        this.client = client;
    }

    /** Create image edit */
    public byte[] createEdit(OpenAiImageEditRequest body) throws Exception {
        return client.requestBytes("POST", ApiPaths.aiPath("/images/edits"), body, null, null, "application/json", false, false);
    }

    /** Create image */
    public byte[] createGeneration(OpenAiImageGenerationRequest body) throws Exception {
        return client.requestBytes("POST", ApiPaths.aiPath("/images/generations"), body, null, null, "application/json", false, false);
    }

    /** Create image variation */
    public byte[] createVariation(OpenAiImageVariationRequest body) throws Exception {
        return client.requestBytes("POST", ApiPaths.aiPath("/images/variations"), body, null, null, "application/json", false, false);
    }




}
