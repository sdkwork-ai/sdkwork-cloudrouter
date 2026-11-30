package com.sdkwork.cloudrouter.backend.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.sdkwork.cloudrouter.backend.http.HttpClient;
import com.sdkwork.cloudrouter.backend.model.*;
import java.util.List;
import java.util.Map;

public class MemoryApi {
    private final HttpClient client;

    public MemoryApi(HttpClient client) {
        this.client = client;
    }

    /** List memory records */
    public MemoriesListResult memoriesList() throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/memory/memories"));
        return client.convertValue(raw, new TypeReference<MemoriesListResult>() {});
    }

    /** List memory categories */
    public SpacesListResult spacesList() throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/memory/spaces"));
        return client.convertValue(raw, new TypeReference<SpacesListResult>() {});
    }




}
