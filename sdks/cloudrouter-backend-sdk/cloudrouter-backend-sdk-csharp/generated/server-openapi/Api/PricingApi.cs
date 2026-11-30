using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Sdkwork.CloudRouter.Backend.Models;
using SdkHttpClient = Sdkwork.CloudRouter.Backend.Http.HttpClient;

namespace Sdkwork.CloudRouter.Backend.Api
{
    public class PricingApi
    {
        private readonly SdkHttpClient _client;

        public PricingApi(SdkHttpClient client)
        {
            _client = client;
        }

        /// <summary>
        /// List pricing default regions
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.DefaultRegionsListResult?> DefaultRegionsListAsync(string? q = null, int? page = null, int? pageSize = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("q", q, "form", true, false, null),
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.DefaultRegionsListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/pricing/default_regions"), queryString));
        }

        /// <summary>
        /// Create pricing default region
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.DefaultRegionsCreateResult?> DefaultRegionsCreateAsync(Sdkwork.CloudRouter.Backend.Models.PricingDefaultRegionCreateRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.DefaultRegionsCreateResult>(ApiPaths.BackendPath("/pricing/default_regions"), body, null, null, "application/json");
        }

        /// <summary>
        /// Delete pricing default region
        /// </summary>
        public async Task DefaultRegionsDeleteAsync(string defaultRegionId)
        {
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/pricing/default_regions/{SerializePathParameter(defaultRegionId, new PathParameterSpec("defaultRegionId", "simple", false))}"));
        }

        /// <summary>
        /// Update pricing default region
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.DefaultRegionsUpdateResult?> DefaultRegionsUpdateAsync(string defaultRegionId, Sdkwork.CloudRouter.Backend.Models.PricingDefaultRegionCreateRequest body)
        {
            return await _client.PatchAsync<Sdkwork.CloudRouter.Backend.Models.DefaultRegionsUpdateResult>(ApiPaths.BackendPath($"/pricing/default_regions/{SerializePathParameter(defaultRegionId, new PathParameterSpec("defaultRegionId", "simple", false))}"), body, null, null, "application/json");
        }

        /// <summary>
        /// List admin official pricing products
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.OfficialProductsListResult?> OfficialProductsListAsync(string? category = null, string? q = null, List<string>? vendorCodes = null, string? regionCode = null, int? page = null, int? pageSize = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("category", category, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
                new QueryParameterSpec("vendor_codes", vendorCodes, "form", false, false, null),
                new QueryParameterSpec("region_code", regionCode, "form", true, false, null),
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.OfficialProductsListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/pricing/official_products"), queryString));
        }

        /// <summary>
        /// List admin official pricing rates
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.OfficialRatesListResult?> OfficialRatesListAsync(string? category = null, string? q = null, string? vendorCode = null, string? regionCode = null, string? meterCode = null, string? currencyCode = null, int? page = null, int? pageSize = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("category", category, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
                new QueryParameterSpec("vendor_code", vendorCode, "form", true, false, null),
                new QueryParameterSpec("region_code", regionCode, "form", true, false, null),
                new QueryParameterSpec("meter_code", meterCode, "form", true, false, null),
                new QueryParameterSpec("currency_code", currencyCode, "form", true, false, null),
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.OfficialRatesListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/pricing/official_rates"), queryString));
        }

        /// <summary>
        /// Refresh admin official pricing rates
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.OfficialRatesRefreshResult?> OfficialRatesRefreshAsync()
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.OfficialRatesRefreshResult>(ApiPaths.BackendPath("/pricing/official_refresh"), null);
        }

        /// <summary>
        /// List pricing plans
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.PlansListResult?> PlansListAsync(string? q = null, string? basePriceSide = null, string? status = null, int? page = null, int? pageSize = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("q", q, "form", true, false, null),
                new QueryParameterSpec("base_price_side", basePriceSide, "form", true, false, null),
                new QueryParameterSpec("status", status, "form", true, false, null),
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.PlansListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/pricing/plans"), queryString));
        }

        /// <summary>
        /// Create pricing plan
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.PlansCreateResult?> PlansCreateAsync(Sdkwork.CloudRouter.Backend.Models.PricingPlanCreateRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.PlansCreateResult>(ApiPaths.BackendPath("/pricing/plans"), body, null, null, "application/json");
        }

        /// <summary>
        /// List pricing plan
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.PlansRetrieveResult?> PlansRetrieveAsync(string planId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.PlansRetrieveResult>(ApiPaths.BackendPath($"/pricing/plans/{SerializePathParameter(planId, new PathParameterSpec("planId", "simple", false))}"));
        }

        /// <summary>
        /// Update pricing plan
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.PlansUpdateResult?> PlansUpdateAsync(string planId, Sdkwork.CloudRouter.Backend.Models.PricingPlanUpdateRequest body)
        {
            return await _client.PatchAsync<Sdkwork.CloudRouter.Backend.Models.PlansUpdateResult>(ApiPaths.BackendPath($"/pricing/plans/{SerializePathParameter(planId, new PathParameterSpec("planId", "simple", false))}"), body, null, null, "application/json");
        }

        /// <summary>
        /// Resolve price setting
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.PriceSettingsRetrieveResult?> PriceSettingsRetrieveAsync(string officialRateCode, string? regionCode = null, string? pricingPlanId = null, string? occurredAt = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("official_rate_code", officialRateCode, "form", true, false, null),
                new QueryParameterSpec("region_code", regionCode, "form", true, false, null),
                new QueryParameterSpec("pricing_plan_id", pricingPlanId, "form", true, false, null),
                new QueryParameterSpec("occurred_at", occurredAt, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.PriceSettingsRetrieveResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/pricing/price_settings/resolve"), queryString));
        }

        /// <summary>
        /// Upsert price setting
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.PriceSettingsUpsertResult?> PriceSettingsUpsertAsync(Sdkwork.CloudRouter.Backend.Models.PriceSettingUpsertRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.PriceSettingsUpsertResult>(ApiPaths.BackendPath("/pricing/price_settings/upsert"), body, null, null, "application/json");
        }

        /// <summary>
        /// List pricing rate cards
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.RateCardsListResult?> RateCardsListAsync(string? subjectType = null, string? pricingPlanId = null, string? status = null, int? page = null, int? pageSize = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("subject_type", subjectType, "form", true, false, null),
                new QueryParameterSpec("pricing_plan_id", pricingPlanId, "form", true, false, null),
                new QueryParameterSpec("status", status, "form", true, false, null),
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.RateCardsListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/pricing/rate_cards"), queryString));
        }

        /// <summary>
        /// Create pricing rate card
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.RateCardsCreateResult?> RateCardsCreateAsync(Sdkwork.CloudRouter.Backend.Models.RateCardCreateRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.RateCardsCreateResult>(ApiPaths.BackendPath("/pricing/rate_cards"), body, null, null, "application/json");
        }

        /// <summary>
        /// Delete pricing rate card
        /// </summary>
        public async Task RateCardsDeleteAsync(string rateCardId)
        {
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/pricing/rate_cards/{SerializePathParameter(rateCardId, new PathParameterSpec("rateCardId", "simple", false))}"));
        }

        /// <summary>
        /// Update pricing rate card
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.RateCardsUpdateResult?> RateCardsUpdateAsync(string rateCardId, Sdkwork.CloudRouter.Backend.Models.RateCardUpdateRequest body)
        {
            return await _client.PatchAsync<Sdkwork.CloudRouter.Backend.Models.RateCardsUpdateResult>(ApiPaths.BackendPath($"/pricing/rate_cards/{SerializePathParameter(rateCardId, new PathParameterSpec("rateCardId", "simple", false))}"), body, null, null, "application/json");
        }

        /// <summary>
        /// List pricing rules
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.RulesListResult?> RulesListAsync(string? q = null, string? pricingPlanId = null, string? status = null, int? page = null, int? pageSize = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("q", q, "form", true, false, null),
                new QueryParameterSpec("pricing_plan_id", pricingPlanId, "form", true, false, null),
                new QueryParameterSpec("status", status, "form", true, false, null),
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.RulesListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/pricing/rules"), queryString));
        }

        /// <summary>
        /// Create pricing rule
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.RulesCreateResult?> RulesCreateAsync(Sdkwork.CloudRouter.Backend.Models.PricingRuleCreateRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.RulesCreateResult>(ApiPaths.BackendPath("/pricing/rules"), body, null, null, "application/json");
        }

        /// <summary>
        /// Delete pricing rule
        /// </summary>
        public async Task RulesDeleteAsync(string ruleId)
        {
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/pricing/rules/{SerializePathParameter(ruleId, new PathParameterSpec("ruleId", "simple", false))}"));
        }

        /// <summary>
        /// Update pricing rule
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.RulesUpdateResult?> RulesUpdateAsync(string ruleId, Sdkwork.CloudRouter.Backend.Models.PricingRuleUpdateRequest body)
        {
            return await _client.PatchAsync<Sdkwork.CloudRouter.Backend.Models.RulesUpdateResult>(ApiPaths.BackendPath($"/pricing/rules/{SerializePathParameter(ruleId, new PathParameterSpec("ruleId", "simple", false))}"), body, null, null, "application/json");
        }

        private sealed record PathParameterSpec(string Name, string Style, bool Explode);

        private static string SerializePathParameter(object? value, PathParameterSpec spec)
        {
            if (value is null)
            {
                return string.Empty;
            }
            var style = string.IsNullOrWhiteSpace(spec.Style) ? "simple" : spec.Style;
            if (value is System.Collections.IDictionary dictionary)
            {
                return SerializePathObject(spec.Name, dictionary, style, spec.Explode);
            }
            if (value is System.Collections.IEnumerable enumerable && value is not string)
            {
                return SerializePathArray(spec.Name, enumerable, style, spec.Explode);
            }
            return PathPrimitivePrefix(spec.Name, style) + Uri.EscapeDataString(value.ToString() ?? string.Empty);
        }

        private static string SerializePathArray(string name, System.Collections.IEnumerable values, string style, bool explode)
        {
            var serialized = new List<string>();
            foreach (var item in values)
            {
                if (item is not null)
                {
                    serialized.Add(Uri.EscapeDataString(item.ToString() ?? string.Empty));
                }
            }
            if (serialized.Count == 0)
            {
                return PathPrefix(name, style);
            }
            if (style == "matrix")
            {
                if (explode)
                {
                    var parts = new List<string>();
                    foreach (var item in serialized)
                    {
                        parts.Add(";" + name + "=" + item);
                    }
                    return string.Join(string.Empty, parts);
                }
                return ";" + name + "=" + string.Join(",", serialized);
            }
            var separator = explode ? "." : ",";
            return PathPrefix(name, style) + string.Join(separator, serialized);
        }

        private static string SerializePathObject(string name, System.Collections.IDictionary values, string style, bool explode)
        {
            var entries = new List<string>();
            var exploded = new List<string>();
            foreach (System.Collections.DictionaryEntry item in values)
            {
                if (item.Value is null)
                {
                    continue;
                }
                var escapedKey = Uri.EscapeDataString(item.Key.ToString() ?? string.Empty);
                var escapedValue = Uri.EscapeDataString(item.Value.ToString() ?? string.Empty);
                if (explode)
                {
                    exploded.Add(style == "matrix" ? ";" + escapedKey + "=" + escapedValue : escapedKey + "=" + escapedValue);
                }
                else
                {
                    entries.Add(escapedKey);
                    entries.Add(escapedValue);
                }
            }
            if (style == "matrix")
            {
                return explode ? string.Join(string.Empty, exploded) : ";" + name + "=" + string.Join(",", entries);
            }
            if (explode)
            {
                var separator = style == "label" ? "." : ",";
                return PathPrefix(name, style) + string.Join(separator, exploded);
            }
            return PathPrefix(name, style) + string.Join(",", entries);
        }

        private static string PathPrefix(string name, string style)
        {
            return style switch
            {
                "label" => ".",
                "matrix" => ";" + name,
                _ => string.Empty,
            };
        }

        private static string PathPrimitivePrefix(string name, string style)
        {
            return style == "matrix" ? ";" + name + "=" : PathPrefix(name, style);
        }

        private sealed record QueryParameterSpec(
            string Name,
            object? Value,
            string Style,
            bool Explode,
            bool AllowReserved,
            string? ContentType);

        private static string BuildQueryString(IEnumerable<QueryParameterSpec> parameters)
        {
            var pairs = new List<string>();
            foreach (var parameter in parameters)
            {
                AppendSerializedParameter(pairs, parameter);
            }
            return string.Join("&", pairs);
        }

        private static void AppendSerializedParameter(List<string> pairs, QueryParameterSpec parameter)
        {
            if (parameter.Value is null)
            {
                return;
            }

            if (!string.IsNullOrWhiteSpace(parameter.ContentType))
            {
                var json = System.Text.Json.JsonSerializer.Serialize(parameter.Value);
                pairs.Add(Uri.EscapeDataString(parameter.Name) + "=" + EncodeQueryValue(json, parameter.AllowReserved));
                return;
            }

            var style = string.IsNullOrWhiteSpace(parameter.Style) ? "form" : parameter.Style;
            if (style == "deepObject" && parameter.Value is System.Collections.IDictionary deepObject)
            {
                AppendDeepObjectParameter(pairs, parameter.Name, deepObject, parameter.AllowReserved);
            }
            else if (parameter.Value is System.Collections.IEnumerable enumerable && parameter.Value is not string && parameter.Value is not System.Collections.IDictionary)
            {
                AppendArrayParameter(pairs, parameter.Name, enumerable, style, parameter.Explode, parameter.AllowReserved);
            }
            else if (parameter.Value is System.Collections.IDictionary dictionary)
            {
                AppendObjectParameter(pairs, parameter.Name, dictionary, style, parameter.Explode, parameter.AllowReserved);
            }
            else
            {
                pairs.Add(Uri.EscapeDataString(parameter.Name) + "=" + EncodeQueryValue(parameter.Value.ToString() ?? string.Empty, parameter.AllowReserved));
            }
        }

        private static void AppendArrayParameter(List<string> pairs, string name, System.Collections.IEnumerable values, string style, bool explode, bool allowReserved)
        {
            var serialized = new List<string>();
            foreach (var item in values)
            {
                if (item is not null)
                {
                    serialized.Add(item.ToString() ?? string.Empty);
                }
            }
            if (serialized.Count == 0)
            {
                return;
            }
            if (style == "form" && explode)
            {
                foreach (var item in serialized)
                {
                    pairs.Add(Uri.EscapeDataString(name) + "=" + EncodeQueryValue(item, allowReserved));
                }
                return;
            }
            pairs.Add(Uri.EscapeDataString(name) + "=" + EncodeQueryValue(string.Join(",", serialized), allowReserved));
        }

        private static void AppendObjectParameter(List<string> pairs, string name, System.Collections.IDictionary values, string style, bool explode, bool allowReserved)
        {
            var serialized = new List<string>();
            foreach (System.Collections.DictionaryEntry item in values)
            {
                if (item.Value is null)
                {
                    continue;
                }
                if (style == "form" && explode)
                {
                    pairs.Add(Uri.EscapeDataString(item.Key.ToString() ?? string.Empty) + "=" + EncodeQueryValue(item.Value.ToString() ?? string.Empty, allowReserved));
                }
                else
                {
                    serialized.Add(item.Key.ToString() ?? string.Empty);
                    serialized.Add(item.Value.ToString() ?? string.Empty);
                }
            }
            if (serialized.Count > 0)
            {
                pairs.Add(Uri.EscapeDataString(name) + "=" + EncodeQueryValue(string.Join(",", serialized), allowReserved));
            }
        }

        private static void AppendDeepObjectParameter(List<string> pairs, string name, System.Collections.IDictionary values, bool allowReserved)
        {
            foreach (System.Collections.DictionaryEntry item in values)
            {
                if (item.Value is not null)
                {
                    pairs.Add(Uri.EscapeDataString(name + "[" + item.Key + "]") + "=" + EncodeQueryValue(item.Value.ToString() ?? string.Empty, allowReserved));
                }
            }
        }

        private static string EncodeQueryValue(string value, bool allowReserved)
        {
            var encoded = Uri.EscapeDataString(value);
            if (!allowReserved)
            {
                return encoded;
            }
            return encoded
                .Replace("%3A", ":").Replace("%2F", "/").Replace("%3F", "?").Replace("%23", "#")
                .Replace("%5B", "[").Replace("%5D", "]").Replace("%40", "@").Replace("%21", "!")
                .Replace("%24", "$").Replace("%26", "&").Replace("%27", "'").Replace("%28", "(")
                .Replace("%29", ")").Replace("%2A", "*").Replace("%2B", "+").Replace("%2C", ",")
                .Replace("%3B", ";").Replace("%3D", "=");
        }

    }
}
