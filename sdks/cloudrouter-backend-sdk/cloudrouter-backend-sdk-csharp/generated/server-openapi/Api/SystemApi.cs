using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Sdkwork.CloudRouter.Backend.Models;
using SdkHttpClient = Sdkwork.CloudRouter.Backend.Http.HttpClient;

namespace Sdkwork.CloudRouter.Backend.Api
{
    public class SystemApi
    {
        private readonly SdkHttpClient _client;

        public SystemApi(SdkHttpClient client)
        {
            _client = client;
        }

        /// <summary>
        /// List overview
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.AnalyticsAdminOverviewRetrieveResult?> AnalyticsAdminOverviewRetrieveAsync(string? timeRange = null, string? startTime = null, string? endTime = null, int? rankingSize = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("time_range", timeRange, "form", true, false, null),
                new QueryParameterSpec("start_time", startTime, "form", true, false, null),
                new QueryParameterSpec("end_time", endTime, "form", true, false, null),
                new QueryParameterSpec("ranking_size", rankingSize, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.AnalyticsAdminOverviewRetrieveResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/system/analytics/admin/overview"), queryString));
        }

        /// <summary>
        /// Retrieve app settings
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.AppSettingsRetrieveResult?> AppSettingsRetrieveAsync(string appId)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("app_id", appId, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.AppSettingsRetrieveResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/system/app/settings"), queryString));
        }

        /// <summary>
        /// Update app settings
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.AppSettingsUpdateResult?> AppSettingsUpdateAsync(Sdkwork.CloudRouter.Backend.Models.AdminAppSettingsUpdateRequest body, string appId)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("app_id", appId, "form", true, false, null),
            });
            return await _client.PatchAsync<Sdkwork.CloudRouter.Backend.Models.AppSettingsUpdateResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/system/app/settings"), queryString), body, null, null, "application/json");
        }

        /// <summary>
        /// List cloud router auth settings
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.AuthSettingsRetrieveResult?> AuthSettingsRetrieveAsync()
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.AuthSettingsRetrieveResult>(ApiPaths.BackendPath("/system/auth/settings"));
        }

        /// <summary>
        /// Update cloud router auth settings
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.AuthSettingsUpdateResult?> AuthSettingsUpdateAsync(Sdkwork.CloudRouter.Backend.Models.AdminAuthSettingsUpdateRequest body)
        {
            return await _client.PatchAsync<Sdkwork.CloudRouter.Backend.Models.AuthSettingsUpdateResult>(ApiPaths.BackendPath("/system/auth/settings"), body, null, null, "application/json");
        }

        /// <summary>
        /// Delete instance
        /// </summary>
        public async Task CacheInstancesDeleteAsync(string instanceName)
        {
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/system/cache/instances/{SerializePathParameter(instanceName, new PathParameterSpec("instanceName", "simple", false))}"));
        }

        /// <summary>
        /// Refresh instance
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CacheInstancesRefreshResult?> CacheInstancesRefreshAsync(string instanceName)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.CacheInstancesRefreshResult>(ApiPaths.BackendPath($"/system/cache/instances/{SerializePathParameter(instanceName, new PathParameterSpec("instanceName", "simple", false))}/refresh"), null);
        }

        /// <summary>
        /// Delete namespace
        /// </summary>
        public async Task CacheNamespacesDeleteAsync(string namespace_)
        {
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/system/cache/namespaces/{SerializePathParameter(namespace_, new PathParameterSpec("namespace", "simple", false))}"));
        }

        /// <summary>
        /// List keys
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CacheNamespacesKeysListResult?> CacheNamespacesKeysListAsync(string namespace_, int? pageSize = null, string? cursor = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("cursor", cursor, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.CacheNamespacesKeysListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath($"/system/cache/namespaces/{SerializePathParameter(namespace_, new PathParameterSpec("namespace", "simple", false))}/keys"), queryString));
        }

        /// <summary>
        /// Delete key
        /// </summary>
        public async Task CacheNamespacesKeysDeleteAsync(string namespace_, string key)
        {
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/system/cache/namespaces/{SerializePathParameter(namespace_, new PathParameterSpec("namespace", "simple", false))}/keys/{SerializePathParameter(key, new PathParameterSpec("key", "simple", false))}"));
        }

        /// <summary>
        /// Refresh namespace
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CacheNamespacesRefreshResult?> CacheNamespacesRefreshAsync(string namespace_)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.CacheNamespacesRefreshResult>(ApiPaths.BackendPath($"/system/cache/namespaces/{SerializePathParameter(namespace_, new PathParameterSpec("namespace", "simple", false))}/refresh"), null);
        }

        /// <summary>
        /// List overview
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CacheOverviewRetrieveResult?> CacheOverviewRetrieveAsync()
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.CacheOverviewRetrieveResult>(ApiPaths.BackendPath("/system/cache/overview"));
        }

        /// <summary>
        /// Refresh all
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CacheRefreshResult?> CacheRefreshAsync()
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.CacheRefreshResult>(ApiPaths.BackendPath("/system/cache/refresh"), null);
        }

        /// <summary>
        /// List chain policy
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ChainsPolicyRetrieveResult?> ChainsPolicyRetrieveAsync()
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.ChainsPolicyRetrieveResult>(ApiPaths.BackendPath("/system/chains/policy"));
        }

        /// <summary>
        /// Update chain policy
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ChainsPolicyUpdateResult?> ChainsPolicyUpdateAsync(Sdkwork.CloudRouter.Backend.Models.ChainPolicyInput body)
        {
            return await _client.PatchAsync<Sdkwork.CloudRouter.Backend.Models.ChainsPolicyUpdateResult>(ApiPaths.BackendPath("/system/chains/policy"), body, null, null, "application/json");
        }

        /// <summary>
        /// List API key chain policy
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ChainsPolicyApiKeyRetrieveResult?> ChainsPolicyApiKeyRetrieveAsync(string apiKeyId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.ChainsPolicyApiKeyRetrieveResult>(ApiPaths.BackendPath($"/system/chains/policy/keys/{SerializePathParameter(apiKeyId, new PathParameterSpec("apiKeyId", "simple", false))}"));
        }

        /// <summary>
        /// List dashboard data
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.DashboardAdminOverviewRetrieveResult?> DashboardAdminOverviewRetrieveAsync()
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.DashboardAdminOverviewRetrieveResult>(ApiPaths.BackendPath("/system/dashboard/admin/overview"));
        }

        /// <summary>
        /// List firewalls
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.FirewallsRulesListResult?> FirewallsRulesListAsync(int? page = null, int? pageSize = null, string? q = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.FirewallsRulesListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/system/firewalls/rules"), queryString));
        }

        /// <summary>
        /// Create firewall
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.FirewallsRulesCreateResult?> FirewallsRulesCreateAsync(Sdkwork.CloudRouter.Backend.Models.AdminFirewallRuleCreateRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.FirewallsRulesCreateResult>(ApiPaths.BackendPath("/system/firewalls/rules"), body, null, null, "application/json");
        }

        /// <summary>
        /// Delete firewall
        /// </summary>
        public async Task FirewallsRulesDeleteAsync(string ruleId)
        {
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/system/firewalls/rules/{SerializePathParameter(ruleId, new PathParameterSpec("ruleId", "simple", false))}"));
        }

        /// <summary>
        /// List installation status
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.InstallationStatusRetrieveResult?> InstallationStatusRetrieveAsync()
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.InstallationStatusRetrieveResult>(ApiPaths.BackendPath("/system/installation/status"));
        }

        /// <summary>
        /// List alerts
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.MonitorAlertsListResult?> MonitorAlertsListAsync(int? page = null, int? pageSize = null, string? q = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.MonitorAlertsListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/system/monitor/alerts"), queryString));
        }

        /// <summary>
        /// List nodes
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.MonitorNodesListResult?> MonitorNodesListAsync(int? page = null, int? pageSize = null, string? q = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.MonitorNodesListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/system/monitor/nodes"), queryString));
        }

        /// <summary>
        /// List performance data
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.MonitorPerformanceListResult?> MonitorPerformanceListAsync(int? page = null, int? pageSize = null, string? q = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.MonitorPerformanceListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/system/monitor/performance"), queryString));
        }

        /// <summary>
        /// List token limits
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.RateLimitsApiKeysListResult?> RateLimitsApiKeysListAsync(int? page = null, int? pageSize = null, string? q = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.RateLimitsApiKeysListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/system/rate_limits/api_keys"), queryString));
        }

        /// <summary>
        /// Create token limit
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.RateLimitsApiKeysCreateResult?> RateLimitsApiKeysCreateAsync(Sdkwork.CloudRouter.Backend.Models.AdminTokenLimitCreateRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.RateLimitsApiKeysCreateResult>(ApiPaths.BackendPath("/system/rate_limits/api_keys"), body, null, null, "application/json");
        }

        /// <summary>
        /// List IP limits
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.RateLimitsIpListResult?> RateLimitsIpListAsync(int? page = null, int? pageSize = null, string? q = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.RateLimitsIpListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/system/rate_limits/ip"), queryString));
        }

        /// <summary>
        /// Create IP limit
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.RateLimitsIpCreateResult?> RateLimitsIpCreateAsync(Sdkwork.CloudRouter.Backend.Models.AdminIpLimitCreateRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.RateLimitsIpCreateResult>(ApiPaths.BackendPath("/system/rate_limits/ip"), body, null, null, "application/json");
        }

        /// <summary>
        /// List model limits
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.RateLimitsModelsListResult?> RateLimitsModelsListAsync(int? page = null, int? pageSize = null, string? q = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.RateLimitsModelsListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/system/rate_limits/models"), queryString));
        }

        /// <summary>
        /// Create model limit
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.RateLimitsModelsCreateResult?> RateLimitsModelsCreateAsync(Sdkwork.CloudRouter.Backend.Models.AdminModelLimitCreateRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.RateLimitsModelsCreateResult>(ApiPaths.BackendPath("/system/rate_limits/models"), body, null, null, "application/json");
        }

        /// <summary>
        /// List logs
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.RecordsListResult?> RecordsListAsync(string? cursor = null, int? pageSize = null, string? user = null, string? token = null, string? model = null, string? seatId = null, string? enterpriseOrderId = null, string? membershipSeatAssignmentId = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("cursor", cursor, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("user", user, "form", true, false, null),
                new QueryParameterSpec("token", token, "form", true, false, null),
                new QueryParameterSpec("model", model, "form", true, false, null),
                new QueryParameterSpec("seat_id", seatId, "form", true, false, null),
                new QueryParameterSpec("enterprise_order_id", enterpriseOrderId, "form", true, false, null),
                new QueryParameterSpec("membership_seat_assignment_id", membershipSeatAssignmentId, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.RecordsListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/system/records"), queryString));
        }

        /// <summary>
        /// List seat summary
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.RecordsSummaryRetrieveResult?> RecordsSummaryRetrieveAsync(string? user = null, string? seatId = null, string? enterpriseOrderId = null, string? membershipSeatAssignmentId = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("user", user, "form", true, false, null),
                new QueryParameterSpec("seat_id", seatId, "form", true, false, null),
                new QueryParameterSpec("enterprise_order_id", enterpriseOrderId, "form", true, false, null),
                new QueryParameterSpec("membership_seat_assignment_id", membershipSeatAssignmentId, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.RecordsSummaryRetrieveResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/system/records/summary"), queryString));
        }

        /// <summary>
        /// List settings
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.RuntimeRegionSettingsRetrieveResult?> RuntimeRegionSettingsRetrieveAsync()
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.RuntimeRegionSettingsRetrieveResult>(ApiPaths.BackendPath("/system/runtime_region/settings"));
        }

        /// <summary>
        /// Update settings
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.RuntimeRegionSettingsUpdateResult?> RuntimeRegionSettingsUpdateAsync(Sdkwork.CloudRouter.Backend.Models.AdminRuntimeRegionSettingsUpdateRequest body)
        {
            return await _client.PatchAsync<Sdkwork.CloudRouter.Backend.Models.RuntimeRegionSettingsUpdateResult>(ApiPaths.BackendPath("/system/runtime_region/settings"), body, null, null, "application/json");
        }

        /// <summary>
        /// List nodes
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ServiceNodesListResult?> ServiceNodesListAsync(string? q = null, string? status = null, int? page = null, int? pageSize = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("q", q, "form", true, false, null),
                new QueryParameterSpec("status", status, "form", true, false, null),
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.ServiceNodesListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/system/service_nodes"), queryString));
        }

        /// <summary>
        /// Create node
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ServiceNodesCreateResult?> ServiceNodesCreateAsync(Sdkwork.CloudRouter.Backend.Models.AdminServiceNodeCreateRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.ServiceNodesCreateResult>(ApiPaths.BackendPath("/system/service_nodes"), body, null, null, "application/json");
        }

        /// <summary>
        /// Delete node
        /// </summary>
        public async Task ServiceNodesDeleteAsync(string nodeId)
        {
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/system/service_nodes/{SerializePathParameter(nodeId, new PathParameterSpec("nodeId", "simple", false))}"));
        }

        /// <summary>
        /// Update node
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ServiceNodesUpdateResult?> ServiceNodesUpdateAsync(string nodeId, Sdkwork.CloudRouter.Backend.Models.AdminServiceNodeUpdateRequest body)
        {
            return await _client.PutAsync<Sdkwork.CloudRouter.Backend.Models.ServiceNodesUpdateResult>(ApiPaths.BackendPath($"/system/service_nodes/{SerializePathParameter(nodeId, new PathParameterSpec("nodeId", "simple", false))}"), body, null, null, "application/json");
        }

        /// <summary>
        /// Update node status
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ServiceNodesStatusUpdateResult?> ServiceNodesStatusUpdateAsync(string nodeId, Sdkwork.CloudRouter.Backend.Models.AdminServiceNodeStatusUpdateRequest body)
        {
            return await _client.PutAsync<Sdkwork.CloudRouter.Backend.Models.ServiceNodesStatusUpdateResult>(ApiPaths.BackendPath($"/system/service_nodes/{SerializePathParameter(nodeId, new PathParameterSpec("nodeId", "simple", false))}/status"), body, null, null, "application/json");
        }

        /// <summary>
        /// List instances
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ServiceRegistryListResult?> ServiceRegistryListAsync(string? service = null, string? q = null, int? page = null, int? pageSize = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("service", service, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.ServiceRegistryListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/system/service_registry/instances"), queryString));
        }

        /// <summary>
        /// Register instance
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ServiceRegistryInstancesCreateResult?> ServiceRegistryInstancesCreateAsync(Sdkwork.CloudRouter.Backend.Models.AdminRegistryRegisterRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.ServiceRegistryInstancesCreateResult>(ApiPaths.BackendPath("/system/service_registry/instances"), body, null, null, "application/json");
        }

        /// <summary>
        /// Deregister instance
        /// </summary>
        public async Task ServiceRegistryInstancesDeleteAsync(string serviceName, string instanceId)
        {
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/system/service_registry/instances/{SerializePathParameter(serviceName, new PathParameterSpec("serviceName", "simple", false))}/{SerializePathParameter(instanceId, new PathParameterSpec("instanceId", "simple", false))}"));
        }

        /// <summary>
        /// Renew instance
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ServiceRegistryInstancesRenewUpdateResult?> ServiceRegistryInstancesRenewUpdateAsync(string serviceName, string instanceId, Sdkwork.CloudRouter.Backend.Models.AdminRegistryRenewRequest body)
        {
            return await _client.PutAsync<Sdkwork.CloudRouter.Backend.Models.ServiceRegistryInstancesRenewUpdateResult>(ApiPaths.BackendPath($"/system/service_registry/instances/{SerializePathParameter(serviceName, new PathParameterSpec("serviceName", "simple", false))}/{SerializePathParameter(instanceId, new PathParameterSpec("instanceId", "simple", false))}/renew"), body, null, null, "application/json");
        }

        /// <summary>
        /// List services
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ServiceRegistryServicesRetrieveResult?> ServiceRegistryRetrieveAsync()
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.ServiceRegistryServicesRetrieveResult>(ApiPaths.BackendPath("/system/service_registry/services"));
        }

        /// <summary>
        /// Discover service
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ServiceRegistryDiscoverRetrieveResult?> ServiceRegistryDiscoverRetrieveAsync(string serviceName)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.ServiceRegistryDiscoverRetrieveResult>(ApiPaths.BackendPath($"/system/service_registry/services/{SerializePathParameter(serviceName, new PathParameterSpec("serviceName", "simple", false))}/discover"));
        }

        /// <summary>
        /// List settings
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.SiteSettingsRetrieveResult?> SiteSettingsRetrieveAsync()
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.SiteSettingsRetrieveResult>(ApiPaths.BackendPath("/system/site/settings"));
        }

        /// <summary>
        /// Update settings
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.SiteSettingsUpdateResult?> SiteSettingsUpdateAsync(Sdkwork.CloudRouter.Backend.Models.AdminSiteSettingsUpdateRequest body)
        {
            return await _client.PatchAsync<Sdkwork.CloudRouter.Backend.Models.SiteSettingsUpdateResult>(ApiPaths.BackendPath("/system/site/settings"), body, null, null, "application/json");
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
