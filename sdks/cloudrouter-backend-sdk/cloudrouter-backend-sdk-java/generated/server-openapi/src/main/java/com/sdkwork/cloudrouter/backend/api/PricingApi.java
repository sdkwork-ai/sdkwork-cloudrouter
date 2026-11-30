package com.sdkwork.cloudrouter.backend.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.sdkwork.cloudrouter.backend.http.HttpClient;
import com.sdkwork.cloudrouter.backend.model.*;
import java.util.List;
import java.util.Map;

public class PricingApi {
    private final HttpClient client;

    public PricingApi(HttpClient client) {
        this.client = client;
    }

    /** List pricing default regions */
    public DefaultRegionsListResult defaultRegionsList(String q, Integer page, Integer pageSize) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("q", q, "form", true, false, null),
            new QueryParameterSpec("page", page, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/default_regions"), query));
        return client.convertValue(raw, new TypeReference<DefaultRegionsListResult>() {});
    }

    /** Create pricing default region */
    public DefaultRegionsCreateResult defaultRegionsCreate(PricingDefaultRegionCreateRequest body) throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/pricing/default_regions"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<DefaultRegionsCreateResult>() {});
    }

    /** Delete pricing default region */
    public Void defaultRegionsDelete(String defaultRegionId) throws Exception {
        client.delete(ApiPaths.backendPath("/pricing/default_regions/" + serializePathParameter(defaultRegionId, new PathParameterSpec("defaultRegionId", "simple", false)) + ""));
        return null;
    }

    /** Update pricing default region */
    public DefaultRegionsUpdateResult defaultRegionsUpdate(String defaultRegionId, PricingDefaultRegionCreateRequest body) throws Exception {
        Object raw = client.patch(ApiPaths.backendPath("/pricing/default_regions/" + serializePathParameter(defaultRegionId, new PathParameterSpec("defaultRegionId", "simple", false)) + ""), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<DefaultRegionsUpdateResult>() {});
    }

    /** List admin official pricing products */
    public OfficialProductsListResult officialProductsList(String category, String q, List<String> vendorCodes, String regionCode, Integer page, Integer pageSize) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("category", category, "form", true, false, null),
            new QueryParameterSpec("q", q, "form", true, false, null),
            new QueryParameterSpec("vendor_codes", vendorCodes, "form", false, false, null),
            new QueryParameterSpec("region_code", regionCode, "form", true, false, null),
            new QueryParameterSpec("page", page, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/official_products"), query));
        return client.convertValue(raw, new TypeReference<OfficialProductsListResult>() {});
    }

    /** List admin official pricing rates */
    public OfficialRatesListResult officialRatesList(String category, String q, String vendorCode, String regionCode, String meterCode, String currencyCode, Integer page, Integer pageSize) throws Exception {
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
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/official_rates"), query));
        return client.convertValue(raw, new TypeReference<OfficialRatesListResult>() {});
    }

    /** Refresh admin official pricing rates */
    public OfficialRatesRefreshResult officialRatesRefresh() throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/pricing/official_refresh"), null);
        return client.convertValue(raw, new TypeReference<OfficialRatesRefreshResult>() {});
    }

    /** List pricing plans */
    public PlansListResult plansList(String q, String basePriceSide, String status, Integer page, Integer pageSize) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("q", q, "form", true, false, null),
            new QueryParameterSpec("base_price_side", basePriceSide, "form", true, false, null),
            new QueryParameterSpec("status", status, "form", true, false, null),
            new QueryParameterSpec("page", page, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/plans"), query));
        return client.convertValue(raw, new TypeReference<PlansListResult>() {});
    }

    /** Create pricing plan */
    public PlansCreateResult plansCreate(PricingPlanCreateRequest body) throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/pricing/plans"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<PlansCreateResult>() {});
    }

    /** List pricing plan */
    public PlansRetrieveResult plansRetrieve(String planId) throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/pricing/plans/" + serializePathParameter(planId, new PathParameterSpec("planId", "simple", false)) + ""));
        return client.convertValue(raw, new TypeReference<PlansRetrieveResult>() {});
    }

    /** Update pricing plan */
    public PlansUpdateResult plansUpdate(String planId, PricingPlanUpdateRequest body) throws Exception {
        Object raw = client.patch(ApiPaths.backendPath("/pricing/plans/" + serializePathParameter(planId, new PathParameterSpec("planId", "simple", false)) + ""), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<PlansUpdateResult>() {});
    }

    /** Resolve price setting */
    public PriceSettingsRetrieveResult priceSettingsRetrieve(String officialRateCode, String regionCode, String pricingPlanId, String occurredAt) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("official_rate_code", officialRateCode, "form", true, false, null),
            new QueryParameterSpec("region_code", regionCode, "form", true, false, null),
            new QueryParameterSpec("pricing_plan_id", pricingPlanId, "form", true, false, null),
            new QueryParameterSpec("occurred_at", occurredAt, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/price_settings/resolve"), query));
        return client.convertValue(raw, new TypeReference<PriceSettingsRetrieveResult>() {});
    }

    /** Upsert price setting */
    public PriceSettingsUpsertResult priceSettingsUpsert(PriceSettingUpsertRequest body) throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/pricing/price_settings/upsert"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<PriceSettingsUpsertResult>() {});
    }

    /** List pricing rate cards */
    public RateCardsListResult rateCardsList(String subjectType, String pricingPlanId, String status, Integer page, Integer pageSize) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("subject_type", subjectType, "form", true, false, null),
            new QueryParameterSpec("pricing_plan_id", pricingPlanId, "form", true, false, null),
            new QueryParameterSpec("status", status, "form", true, false, null),
            new QueryParameterSpec("page", page, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/rate_cards"), query));
        return client.convertValue(raw, new TypeReference<RateCardsListResult>() {});
    }

    /** Create pricing rate card */
    public RateCardsCreateResult rateCardsCreate(RateCardCreateRequest body) throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/pricing/rate_cards"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<RateCardsCreateResult>() {});
    }

    /** Delete pricing rate card */
    public Void rateCardsDelete(String rateCardId) throws Exception {
        client.delete(ApiPaths.backendPath("/pricing/rate_cards/" + serializePathParameter(rateCardId, new PathParameterSpec("rateCardId", "simple", false)) + ""));
        return null;
    }

    /** Update pricing rate card */
    public RateCardsUpdateResult rateCardsUpdate(String rateCardId, RateCardUpdateRequest body) throws Exception {
        Object raw = client.patch(ApiPaths.backendPath("/pricing/rate_cards/" + serializePathParameter(rateCardId, new PathParameterSpec("rateCardId", "simple", false)) + ""), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<RateCardsUpdateResult>() {});
    }

    /** List pricing rules */
    public RulesListResult rulesList(String q, String pricingPlanId, String status, Integer page, Integer pageSize) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("q", q, "form", true, false, null),
            new QueryParameterSpec("pricing_plan_id", pricingPlanId, "form", true, false, null),
            new QueryParameterSpec("status", status, "form", true, false, null),
            new QueryParameterSpec("page", page, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/pricing/rules"), query));
        return client.convertValue(raw, new TypeReference<RulesListResult>() {});
    }

    /** Create pricing rule */
    public RulesCreateResult rulesCreate(PricingRuleCreateRequest body) throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/pricing/rules"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<RulesCreateResult>() {});
    }

    /** Delete pricing rule */
    public Void rulesDelete(String ruleId) throws Exception {
        client.delete(ApiPaths.backendPath("/pricing/rules/" + serializePathParameter(ruleId, new PathParameterSpec("ruleId", "simple", false)) + ""));
        return null;
    }

    /** Update pricing rule */
    public RulesUpdateResult rulesUpdate(String ruleId, PricingRuleUpdateRequest body) throws Exception {
        Object raw = client.patch(ApiPaths.backendPath("/pricing/rules/" + serializePathParameter(ruleId, new PathParameterSpec("ruleId", "simple", false)) + ""), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<RulesUpdateResult>() {});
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
