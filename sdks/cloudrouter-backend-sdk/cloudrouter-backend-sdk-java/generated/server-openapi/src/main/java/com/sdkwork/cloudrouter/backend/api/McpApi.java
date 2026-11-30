package com.sdkwork.cloudrouter.backend.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.sdkwork.cloudrouter.backend.http.HttpClient;
import com.sdkwork.cloudrouter.backend.model.*;
import java.util.List;
import java.util.Map;

public class McpApi {
    private final HttpClient client;

    public McpApi(HttpClient client) {
        this.client = client;
    }

    /** List admin categories */
    public CategoriesListResult categoriesList() throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/mcp/categories"));
        return client.convertValue(raw, new TypeReference<CategoriesListResult>() {});
    }

    /** Upsert admin category */
    public CategoriesCreateResult categoriesCreate() throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/mcp/categories"), null);
        return client.convertValue(raw, new TypeReference<CategoriesCreateResult>() {});
    }

    /** List admin invocations */
    public InvocationsListResult invocationsList() throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/mcp/invocations"));
        return client.convertValue(raw, new TypeReference<InvocationsListResult>() {});
    }

    /** Append admin invocation */
    public InvocationsCreateResult invocationsCreate() throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/mcp/invocations"), null);
        return client.convertValue(raw, new TypeReference<InvocationsCreateResult>() {});
    }

    /** List admin servers */
    public ServersListResult serversList() throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/mcp/servers"));
        return client.convertValue(raw, new TypeReference<ServersListResult>() {});
    }

    /** Create admin server */
    public ServersCreateResult serversCreate() throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/mcp/servers"), null);
        return client.convertValue(raw, new TypeReference<ServersCreateResult>() {});
    }

    /** List admin connectors */
    public ServersConnectorsListResult serversConnectorsList(String serverId) throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/mcp/servers/" + serializePathParameter(serverId, new PathParameterSpec("serverId", "simple", false)) + "/connectors"));
        return client.convertValue(raw, new TypeReference<ServersConnectorsListResult>() {});
    }

    /** Upsert admin connector */
    public ServersConnectorsCreateResult serversConnectorsCreate(String serverId) throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/mcp/servers/" + serializePathParameter(serverId, new PathParameterSpec("serverId", "simple", false)) + "/connectors"), null);
        return client.convertValue(raw, new TypeReference<ServersConnectorsCreateResult>() {});
    }

    /** Delete admin connector */
    public Void serversConnectorsDelete(String serverId, String connectorKey) throws Exception {
        client.delete(ApiPaths.backendPath("/mcp/servers/" + serializePathParameter(serverId, new PathParameterSpec("serverId", "simple", false)) + "/connectors/" + serializePathParameter(connectorKey, new PathParameterSpec("connectorKey", "simple", false)) + ""));
        return null;
    }

    /** Upsert admin prompt */
    public ServersPromptsCreateResult serversPromptsCreate(String serverId) throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/mcp/servers/" + serializePathParameter(serverId, new PathParameterSpec("serverId", "simple", false)) + "/prompts"), null);
        return client.convertValue(raw, new TypeReference<ServersPromptsCreateResult>() {});
    }

    /** Upsert admin resource */
    public ServersResourcesCreateResult serversResourcesCreate(String serverId) throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/mcp/servers/" + serializePathParameter(serverId, new PathParameterSpec("serverId", "simple", false)) + "/resources"), null);
        return client.convertValue(raw, new TypeReference<ServersResourcesCreateResult>() {});
    }

    /** Upsert admin tool */
    public ServersToolsCreateResult serversToolsCreate(String serverId) throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/mcp/servers/" + serializePathParameter(serverId, new PathParameterSpec("serverId", "simple", false)) + "/tools"), null);
        return client.convertValue(raw, new TypeReference<ServersToolsCreateResult>() {});
    }

    /** Delete admin server */
    public Void serversDelete(String serverKey) throws Exception {
        client.delete(ApiPaths.backendPath("/mcp/servers/" + serializePathParameter(serverKey, new PathParameterSpec("serverKey", "simple", false)) + ""));
        return null;
    }

    /** Update admin server */
    public ServersUpdateResult serversUpdate(String serverKey) throws Exception {
        Object raw = client.put(ApiPaths.backendPath("/mcp/servers/" + serializePathParameter(serverKey, new PathParameterSpec("serverKey", "simple", false)) + ""), null);
        return client.convertValue(raw, new TypeReference<ServersUpdateResult>() {});
    }

    private record PathParameterSpec(String name, String style, boolean explode) {}

    private static String serializePathParameter(Object value, PathParameterSpec spec) {
        if (value == null) {
            return "";
        }
        String style = spec.style() == null || spec.style().isBlank() ? "simple" : spec.style();
        if (value instanceof Iterable<?> iterable) {
            return serializePathArray(spec.name(), iterable, style, spec.explode());
        }
        if (value instanceof Map<?, ?> map) {
            return serializePathObject(spec.name(), map, style, spec.explode());
        }
        return pathPrimitivePrefix(spec.name(), style) + pathEncode(String.valueOf(value));
    }

    private static String serializePathArray(String name, Iterable<?> values, String style, boolean explode) {
        List<String> serialized = new java.util.ArrayList<>();
        for (Object item : values) {
            if (item != null) {
                serialized.add(pathEncode(String.valueOf(item)));
            }
        }
        if (serialized.isEmpty()) {
            return pathPrefix(name, style);
        }
        if ("matrix".equals(style)) {
            if (explode) {
                List<String> parts = new java.util.ArrayList<>();
                for (String item : serialized) {
                    parts.add(";" + name + "=" + item);
                }
                return String.join("", parts);
            }
            return ";" + name + "=" + String.join(",", serialized);
        }
        String separator = explode ? "." : ",";
        return pathPrefix(name, style) + String.join(separator, serialized);
    }

    private static String serializePathObject(String name, Map<?, ?> values, String style, boolean explode) {
        List<String> entries = new java.util.ArrayList<>();
        List<String> exploded = new java.util.ArrayList<>();
        values.forEach((key, value) -> {
            if (value == null) {
                return;
            }
            String escapedKey = pathEncode(String.valueOf(key));
            String escapedValue = pathEncode(String.valueOf(value));
            if (explode) {
                if ("matrix".equals(style)) {
                    exploded.add(";" + escapedKey + "=" + escapedValue);
                } else {
                    exploded.add(escapedKey + "=" + escapedValue);
                }
            } else {
                entries.add(escapedKey);
                entries.add(escapedValue);
            }
        });
        if ("matrix".equals(style)) {
            if (explode) {
                return String.join("", exploded);
            }
            return ";" + name + "=" + String.join(",", entries);
        }
        if (explode) {
            String separator = "label".equals(style) ? "." : ",";
            return pathPrefix(name, style) + String.join(separator, exploded);
        }
        return pathPrefix(name, style) + String.join(",", entries);
    }

    private static String pathPrefix(String name, String style) {
        if ("label".equals(style)) {
            return ".";
        }
        if ("matrix".equals(style)) {
            return ";" + name;
        }
        return "";
    }

    private static String pathPrimitivePrefix(String name, String style) {
        if ("matrix".equals(style)) {
            return ";" + name + "=";
        }
        return pathPrefix(name, style);
    }

    private static String pathEncode(String value) {
        return java.net.URLEncoder.encode(value, java.nio.charset.StandardCharsets.UTF_8).replace("+", "%20");
    }



}
