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

    /** Kling create avatar video */
    public KlingVideoGenerationTask createV1VideosAvatar(KlingAvatarCreateRequest body) throws Exception {
        Object raw = client.post("/kling/v1/videos/avatar", body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<KlingVideoGenerationTask>() {});
    }

    /** Kling video generation */
    public KlingVideoGenerationTask createV1VideosGeneration(KlingVideoGenerationRequest body) throws Exception {
        Object raw = client.post("/kling/v1/videos/generations", body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<KlingVideoGenerationTask>() {});
    }

    /** Kling retrieve video generation */
    public KlingVideoGenerationTask listV1VideosGenerations(String taskId) throws Exception {
        Object raw = client.get("/kling/v1/videos/generations/" + serializePathParameter(taskId, new PathParameterSpec("task_id", "simple", false)) + "");
        return client.convertValue(raw, new TypeReference<KlingVideoGenerationTask>() {});
    }

    /** Kling image to video */
    public KlingVideoGenerationTask createV1VideosImage2video(KlingImageToVideoRequest body) throws Exception {
        Object raw = client.post("/kling/v1/videos/image2video", body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<KlingVideoGenerationTask>() {});
    }

    /** Kling retrieve image-to-video generation */
    public KlingVideoGenerationTask listV1VideosImage2video(String taskId) throws Exception {
        Object raw = client.get("/kling/v1/videos/image2video/" + serializePathParameter(taskId, new PathParameterSpec("task_id", "simple", false)) + "");
        return client.convertValue(raw, new TypeReference<KlingVideoGenerationTask>() {});
    }

    /** Kling create motion control video */
    public KlingVideoGenerationTask createV1VideosMotionControl(KlingMotionControlRequest body) throws Exception {
        Object raw = client.post("/kling/v1/videos/motion-control", body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<KlingVideoGenerationTask>() {});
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
