using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Sdkwork.CloudRouter.App.Models;
using SdkHttpClient = Sdkwork.CloudRouter.App.Http.HttpClient;

namespace Sdkwork.CloudRouter.App.Api
{
    public class AiApi
    {
        private readonly SdkHttpClient _client;

        public AiApi(SdkHttpClient client)
        {
            _client = client;
        }

        /// <summary>
        /// List dashboard overview
        /// </summary>
        public async Task<Sdkwork.CloudRouter.App.Models.DashboardOverviewRetrieveResult?> DashboardOverviewRetrieveAsync(string? timeRange = null, string? startTime = null, string? endTime = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("time_range", timeRange, "form", true, false, null),
                new QueryParameterSpec("start_time", startTime, "form", true, false, null),
                new QueryParameterSpec("end_time", endTime, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.App.Models.DashboardOverviewRetrieveResult>(ApiPaths.AppendQueryString(ApiPaths.AppPath("/ai/dashboard/overview"), queryString));
        }

        /// <summary>
        /// List traces
        /// </summary>
        public async Task<Sdkwork.CloudRouter.App.Models.GatewayTracesListResult?> GatewayTracesListAsync(string? cursor = null, int? pageSize = null, string? q = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("cursor", cursor, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.App.Models.GatewayTracesListResult>(ApiPaths.AppendQueryString(ApiPaths.AppPath("/ai/gateway/traces"), queryString));
        }

        /// <summary>
        /// List official pricing rates
        /// </summary>
        public async Task<Sdkwork.CloudRouter.App.Models.PricingRatesListResult?> PricingRatesListAsync(string? category = null, string? q = null, string? vendorCode = null, string? regionCode = null, string? meterCode = null, string? currencyCode = null, int? page = null, int? pageSize = null)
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
            return await _client.GetAsync<Sdkwork.CloudRouter.App.Models.PricingRatesListResult>(ApiPaths.AppendQueryString(ApiPaths.AppPath("/ai/pricing/rates"), queryString));
        }

        /// <summary>
        /// List routing account groups
        /// </summary>
        public async Task<Sdkwork.CloudRouter.App.Models.RoutingAccountGroupsListResult?> RoutingAccountGroupsListAsync(int? page = null, int? pageSize = null, string? q = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.App.Models.RoutingAccountGroupsListResult>(ApiPaths.AppendQueryString(ApiPaths.AppPath("/ai/routing/account_groups"), queryString));
        }

        /// <summary>
        /// List routing API keys
        /// </summary>
        public async Task<Sdkwork.CloudRouter.App.Models.RoutingApiKeysListResult?> RoutingApiKeysListAsync(int? page = null, int? pageSize = null, string? q = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.App.Models.RoutingApiKeysListResult>(ApiPaths.AppendQueryString(ApiPaths.AppPath("/ai/routing/api_keys"), queryString));
        }

        /// <summary>
        /// List model group catalog
        /// </summary>
        public async Task<Sdkwork.CloudRouter.App.Models.RoutingModelGroupCatalogRetrieveResult?> RoutingModelGroupCatalogRetrieveAsync(string? modality = null, string? vendorCode = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("modality", modality, "form", true, false, null),
                new QueryParameterSpec("vendor_code", vendorCode, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.App.Models.RoutingModelGroupCatalogRetrieveResult>(ApiPaths.AppendQueryString(ApiPaths.AppPath("/ai/routing/model_group_catalog"), queryString));
        }

        /// <summary>
        /// List model group defaults
        /// </summary>
        public async Task<Sdkwork.CloudRouter.App.Models.RoutingModelGroupDefaultsRetrieveResult?> RoutingModelGroupDefaultsRetrieveAsync()
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.App.Models.RoutingModelGroupDefaultsRetrieveResult>(ApiPaths.AppPath("/ai/routing/model_group_defaults"));
        }

        /// <summary>
        /// Set model group default
        /// </summary>
        public async Task<Sdkwork.CloudRouter.App.Models.RoutingModelGroupDefaultsUpdateResult?> RoutingModelGroupDefaultsUpdateAsync(Sdkwork.CloudRouter.App.Models.AppRoutingModelGroupDefaultRequest body)
        {
            return await _client.PutAsync<Sdkwork.CloudRouter.App.Models.RoutingModelGroupDefaultsUpdateResult>(ApiPaths.AppPath("/ai/routing/model_group_defaults"), body, null, null, "application/json");
        }

        /// <summary>
        /// List model groups
        /// </summary>
        public async Task<Sdkwork.CloudRouter.App.Models.RoutingModelGroupsRetrieveResult?> RoutingModelGroupsRetrieveAsync(string model)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("model", model, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.App.Models.RoutingModelGroupsRetrieveResult>(ApiPaths.AppendQueryString(ApiPaths.AppPath("/ai/routing/model_groups"), queryString));
        }

        /// <summary>
        /// List routing request traces
        /// </summary>
        public async Task<Sdkwork.CloudRouter.App.Models.RoutingRequestTracesListResult?> RoutingRequestTracesListAsync(string? cursor = null, int? pageSize = null, string? q = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("cursor", cursor, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.App.Models.RoutingRequestTracesListResult>(ApiPaths.AppendQueryString(ApiPaths.AppPath("/ai/routing/request_traces"), queryString));
        }

        /// <summary>
        /// List routing usage
        /// </summary>
        public async Task<Sdkwork.CloudRouter.App.Models.RoutingUsageRetrieveResult?> RoutingUsageRetrieveAsync()
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.App.Models.RoutingUsageRetrieveResult>(ApiPaths.AppPath("/ai/routing/usage"));
        }

        /// <summary>
        /// List settlements dashboard
        /// </summary>
        public async Task<Sdkwork.CloudRouter.App.Models.SettlementsDashboardRetrieveResult?> SettlementsDashboardRetrieveAsync(string? year = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("year", year, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.App.Models.SettlementsDashboardRetrieveResult>(ApiPaths.AppendQueryString(ApiPaths.AppPath("/ai/settlements/dashboard"), queryString));
        }

        /// <summary>
        /// List logs
        /// </summary>
        public async Task<Sdkwork.CloudRouter.App.Models.UsageLogsListResult?> UsageLogsListAsync(string? cursor = null, int? pageSize = null, string? q = null, string? status = null, string? startTime = null, string? endTime = null, string? membershipSeatAssignmentId = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("cursor", cursor, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
                new QueryParameterSpec("status", status, "form", true, false, null),
                new QueryParameterSpec("start_time", startTime, "form", true, false, null),
                new QueryParameterSpec("end_time", endTime, "form", true, false, null),
                new QueryParameterSpec("membership_seat_assignment_id", membershipSeatAssignmentId, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.App.Models.UsageLogsListResult>(ApiPaths.AppendQueryString(ApiPaths.AppPath("/ai/usage/logs"), queryString));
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
