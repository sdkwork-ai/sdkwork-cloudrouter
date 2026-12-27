package com.sdkwork.cloudrouter.app.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.sdkwork.cloudrouter.app.http.HttpClient;
import com.sdkwork.cloudrouter.app.model.*;
import java.util.List;
import java.util.Map;

public class AiApi {
    private final HttpClient client;

    public AiApi(HttpClient client) {
        this.client = client;
    }

    /** List dashboard overview */
    public DashboardOverviewRetrieveResult dashboardOverviewRetrieve(String timeRange, String startTime, String endTime) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("time_range", timeRange, "form", true, false, null),
            new QueryParameterSpec("start_time", startTime, "form", true, false, null),
            new QueryParameterSpec("end_time", endTime, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/dashboard/overview"), query));
        return client.convertValue(raw, new TypeReference<DashboardOverviewRetrieveResult>() {});
    }

    /** List traces */
    public GatewayTracesListResult gatewayTracesList(String cursor, Integer pageSize, String q) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("cursor", cursor, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            new QueryParameterSpec("q", q, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/gateway/traces"), query));
        return client.convertValue(raw, new TypeReference<GatewayTracesListResult>() {});
    }

    /** List official pricing rates */
    public PricingRatesListResult pricingRatesList(String category, String q, String vendorCode, String regionCode, String meterCode, String currencyCode, Integer page, Integer pageSize) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("category", category, "form", true, false, null),
            new QueryParameterSpec("q", q, "form", true, false, null),
            new QueryParameterSpec("vendor_code", vendorCode, "form", true, false, null),
            new QueryParameterSpec("region_code", regionCode, "form", true, false, null),
            new QueryParameterSpec("meter_code", meterCode, "form", true, false, null),
            new QueryParameterSpec("currency_code", currencyCode, "form", true, false, null),
            new QueryParameterSpec("page", page, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/pricing/rates"), query));
        return client.convertValue(raw, new TypeReference<PricingRatesListResult>() {});
    }

    /** List routing account groups */
    public RoutingAccountGroupsListResult routingAccountGroupsList(Integer page, Integer pageSize, String q) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("page", page, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            new QueryParameterSpec("q", q, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/routing/account_groups"), query));
        return client.convertValue(raw, new TypeReference<RoutingAccountGroupsListResult>() {});
    }

    /** List routing API keys */
    public RoutingApiKeysListResult routingApiKeysList(Integer page, Integer pageSize, String q) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("page", page, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            new QueryParameterSpec("q", q, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/routing/api_keys"), query));
        return client.convertValue(raw, new TypeReference<RoutingApiKeysListResult>() {});
    }

    /** List model group catalog */
    public RoutingModelGroupCatalogRetrieveResult routingModelGroupCatalogRetrieve(String modality, String vendorCode) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("modality", modality, "form", true, false, null),
            new QueryParameterSpec("vendor_code", vendorCode, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/routing/model_group_catalog"), query));
        return client.convertValue(raw, new TypeReference<RoutingModelGroupCatalogRetrieveResult>() {});
    }

    /** List model group defaults */
    public RoutingModelGroupDefaultsRetrieveResult routingModelGroupDefaultsRetrieve() throws Exception {
        Object raw = client.get(ApiPaths.appPath("/ai/routing/model_group_defaults"));
        return client.convertValue(raw, new TypeReference<RoutingModelGroupDefaultsRetrieveResult>() {});
    }

    /** Set model group default */
    public RoutingModelGroupDefaultsUpdateResult routingModelGroupDefaultsUpdate(AppRoutingModelGroupDefaultRequest body) throws Exception {
        Object raw = client.put(ApiPaths.appPath("/ai/routing/model_group_defaults"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<RoutingModelGroupDefaultsUpdateResult>() {});
    }

    /** List model groups */
    public RoutingModelGroupsRetrieveResult routingModelGroupsRetrieve(String model) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("model", model, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/routing/model_groups"), query));
        return client.convertValue(raw, new TypeReference<RoutingModelGroupsRetrieveResult>() {});
    }

    /** List routing request traces */
    public RoutingRequestTracesListResult routingRequestTracesList(String cursor, Integer pageSize, String q) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("cursor", cursor, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            new QueryParameterSpec("q", q, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/routing/request_traces"), query));
        return client.convertValue(raw, new TypeReference<RoutingRequestTracesListResult>() {});
    }

    /** List routing usage */
    public RoutingUsageRetrieveResult routingUsageRetrieve() throws Exception {
        Object raw = client.get(ApiPaths.appPath("/ai/routing/usage"));
        return client.convertValue(raw, new TypeReference<RoutingUsageRetrieveResult>() {});
    }

    /** List settlements dashboard */
    public SettlementsDashboardRetrieveResult settlementsDashboardRetrieve(String year) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("year", year, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/settlements/dashboard"), query));
        return client.convertValue(raw, new TypeReference<SettlementsDashboardRetrieveResult>() {});
    }

    /** List logs */
    public UsageLogsListResult usageLogsList(String cursor, Integer pageSize, String q, String status, String startTime, String endTime, String membershipSeatAssignmentId) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("cursor", cursor, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            new QueryParameterSpec("q", q, "form", true, false, null),
            new QueryParameterSpec("status", status, "form", true, false, null),
            new QueryParameterSpec("start_time", startTime, "form", true, false, null),
            new QueryParameterSpec("end_time", endTime, "form", true, false, null),
            new QueryParameterSpec("membership_seat_assignment_id", membershipSeatAssignmentId, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.appPath("/ai/usage/logs"), query));
        return client.convertValue(raw, new TypeReference<UsageLogsListResult>() {});
    }


    private record QueryParameterSpec(String name, Object value, String style, boolean explode, boolean allowReserved, String contentType) {}

    private static String buildQueryString(List<QueryParameterSpec> parameters) throws Exception {
        List<String> pairs = new java.util.ArrayList<>();
        for (QueryParameterSpec parameter : parameters) {
            appendSerializedParameter(pairs, parameter);
        }
        return String.join("&", pairs);
    }

    private static void appendSerializedParameter(List<String> pairs, QueryParameterSpec parameter) throws Exception {
        if (parameter.value() == null) {
            return;
        }
        if (parameter.contentType() != null && !parameter.contentType().isBlank()) {
            String json = clientObjectMapper().writeValueAsString(parameter.value());
            pairs.add(urlEncode(parameter.name()) + "=" + encodeQueryValue(json, parameter.allowReserved()));
            return;
        }

        String style = parameter.style() == null || parameter.style().isBlank() ? "form" : parameter.style();
        Object value = parameter.value();
        if ("deepObject".equals(style) && value instanceof Map<?, ?> map) {
            appendDeepObjectParameter(pairs, parameter.name(), map, parameter.allowReserved());
        } else if (value instanceof Iterable<?> iterable) {
            appendArrayParameter(pairs, parameter.name(), iterable, style, parameter.explode(), parameter.allowReserved());
        } else if (value instanceof Map<?, ?> map) {
            appendObjectParameter(pairs, parameter.name(), map, style, parameter.explode(), parameter.allowReserved());
        } else {
            pairs.add(urlEncode(parameter.name()) + "=" + encodeQueryValue(String.valueOf(value), parameter.allowReserved()));
        }
    }

    private static void appendArrayParameter(List<String> pairs, String name, Iterable<?> values, String style, boolean explode, boolean allowReserved) {
        List<String> serialized = new java.util.ArrayList<>();
        for (Object item : values) {
            if (item != null) {
                serialized.add(String.valueOf(item));
            }
        }
        if (serialized.isEmpty()) {
            return;
        }
        if ("form".equals(style) && explode) {
            for (String item : serialized) {
                pairs.add(urlEncode(name) + "=" + encodeQueryValue(item, allowReserved));
            }
            return;
        }
        pairs.add(urlEncode(name) + "=" + encodeQueryValue(String.join(",", serialized), allowReserved));
    }

    private static void appendObjectParameter(List<String> pairs, String name, Map<?, ?> values, String style, boolean explode, boolean allowReserved) {
        List<String> serialized = new java.util.ArrayList<>();
        values.forEach((key, value) -> {
            if (value == null) {
                return;
            }
            if ("form".equals(style) && explode) {
                pairs.add(urlEncode(String.valueOf(key)) + "=" + encodeQueryValue(String.valueOf(value), allowReserved));
            } else {
                serialized.add(String.valueOf(key));
                serialized.add(String.valueOf(value));
            }
        });
        if (!serialized.isEmpty()) {
            pairs.add(urlEncode(name) + "=" + encodeQueryValue(String.join(",", serialized), allowReserved));
        }
    }

    private static void appendDeepObjectParameter(List<String> pairs, String name, Map<?, ?> values, boolean allowReserved) {
        values.forEach((key, value) -> {
            if (value != null) {
                pairs.add(urlEncode(name + "[" + key + "]") + "=" + encodeQueryValue(String.valueOf(value), allowReserved));
            }
        });
    }

    private static String encodeQueryValue(String value, boolean allowReserved) {
        String encoded = urlEncode(value);
        if (!allowReserved) {
            return encoded;
        }
        return encoded
            .replace("%3A", ":").replace("%2F", "/").replace("%3F", "?").replace("%23", "#")
            .replace("%5B", "[").replace("%5D", "]").replace("%40", "@").replace("%21", "!")
            .replace("%24", "$").replace("%26", "&").replace("%27", "'").replace("%28", "(")
            .replace("%29", ")").replace("%2A", "*").replace("%2B", "+").replace("%2C", ",")
            .replace("%3B", ";").replace("%3D", "=");
    }

    private static com.fasterxml.jackson.databind.ObjectMapper clientObjectMapper() {
        return new com.fasterxml.jackson.databind.ObjectMapper();
    }


    private static String urlEncode(String value) {
        return java.net.URLEncoder.encode(value, java.nio.charset.StandardCharsets.UTF_8);
    }
}
