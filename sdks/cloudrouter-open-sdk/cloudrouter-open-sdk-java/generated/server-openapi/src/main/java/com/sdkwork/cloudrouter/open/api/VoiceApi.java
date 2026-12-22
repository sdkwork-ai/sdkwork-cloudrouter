package com.sdkwork.cloudrouter.open.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.sdkwork.cloudrouter.open.http.HttpClient;
import com.sdkwork.cloudrouter.open.model.*;
import java.util.List;
import java.util.Map;

public class VoiceApi {
    private final HttpClient client;

    public VoiceApi(HttpClient client) {
        this.client = client;
    }

    /** Create an instant voice clone */
    public ElevenLabsVoiceAddResponse createAdd(ElevenLabsVoiceAddRequest body) throws Exception {
        Object raw = client.post(ApiPaths.aiPath("/voices/add"), body, null, null, "multipart/form-data");
        return client.convertValue(raw, new TypeReference<ElevenLabsVoiceAddResponse>() {});
    }




}
