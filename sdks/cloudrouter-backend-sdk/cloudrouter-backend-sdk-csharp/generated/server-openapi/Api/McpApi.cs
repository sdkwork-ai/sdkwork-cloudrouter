using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Sdkwork.CloudRouter.Backend.Models;
using SdkHttpClient = Sdkwork.CloudRouter.Backend.Http.HttpClient;

namespace Sdkwork.CloudRouter.Backend.Api
{
    public class McpApi
    {
        private readonly SdkHttpClient _client;

        public McpApi(SdkHttpClient client)
        {
            _client = client;
        }

        /// <summary>
        /// List admin categories
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CategoriesListResult?> CategoriesListAsync()
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.CategoriesListResult>(ApiPaths.BackendPath("/mcp/categories"));
        }

        /// <summary>
        /// Upsert admin category
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CategoriesCreateResult?> CategoriesCreateAsync()
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.CategoriesCreateResult>(ApiPaths.BackendPath("/mcp/categories"), null);
        }

        /// <summary>
        /// List admin invocations
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.InvocationsListResult?> InvocationsListAsync()
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.InvocationsListResult>(ApiPaths.BackendPath("/mcp/invocations"));
        }

        /// <summary>
        /// Append admin invocation
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.InvocationsCreateResult?> InvocationsCreateAsync()
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.InvocationsCreateResult>(ApiPaths.BackendPath("/mcp/invocations"), null);
        }

        /// <summary>
        /// List admin servers
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ServersListResult?> ServersListAsync()
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.ServersListResult>(ApiPaths.BackendPath("/mcp/servers"));
        }

        /// <summary>
        /// Create admin server
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ServersCreateResult?> ServersCreateAsync()
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.ServersCreateResult>(ApiPaths.BackendPath("/mcp/servers"), null);
        }

        /// <summary>
        /// List admin connectors
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ServersConnectorsListResult?> ServersConnectorsListAsync(string serverId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.ServersConnectorsListResult>(ApiPaths.BackendPath($"/mcp/servers/{SerializePathParameter(serverId, new PathParameterSpec("serverId", "simple", false))}/connectors"));
        }

        /// <summary>
        /// Upsert admin connector
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ServersConnectorsCreateResult?> ServersConnectorsCreateAsync(string serverId)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.ServersConnectorsCreateResult>(ApiPaths.BackendPath($"/mcp/servers/{SerializePathParameter(serverId, new PathParameterSpec("serverId", "simple", false))}/connectors"), null);
        }

        /// <summary>
        /// Delete admin connector
        /// </summary>
        public async Task ServersConnectorsDeleteAsync(string serverId, string connectorKey)
        {
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/mcp/servers/{SerializePathParameter(serverId, new PathParameterSpec("serverId", "simple", false))}/connectors/{SerializePathParameter(connectorKey, new PathParameterSpec("connectorKey", "simple", false))}"));
        }

        /// <summary>
        /// Upsert admin prompt
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ServersPromptsCreateResult?> ServersPromptsCreateAsync(string serverId)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.ServersPromptsCreateResult>(ApiPaths.BackendPath($"/mcp/servers/{SerializePathParameter(serverId, new PathParameterSpec("serverId", "simple", false))}/prompts"), null);
        }

        /// <summary>
        /// Upsert admin resource
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ServersResourcesCreateResult?> ServersResourcesCreateAsync(string serverId)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.ServersResourcesCreateResult>(ApiPaths.BackendPath($"/mcp/servers/{SerializePathParameter(serverId, new PathParameterSpec("serverId", "simple", false))}/resources"), null);
        }

        /// <summary>
        /// Upsert admin tool
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ServersToolsCreateResult?> ServersToolsCreateAsync(string serverId)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.ServersToolsCreateResult>(ApiPaths.BackendPath($"/mcp/servers/{SerializePathParameter(serverId, new PathParameterSpec("serverId", "simple", false))}/tools"), null);
        }

        /// <summary>
        /// Delete admin server
        /// </summary>
        public async Task ServersDeleteAsync(string serverKey)
        {
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/mcp/servers/{SerializePathParameter(serverKey, new PathParameterSpec("serverKey", "simple", false))}"));
        }

        /// <summary>
        /// Update admin server
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.ServersUpdateResult?> ServersUpdateAsync(string serverKey)
        {
            return await _client.PutAsync<Sdkwork.CloudRouter.Backend.Models.ServersUpdateResult>(ApiPaths.BackendPath($"/mcp/servers/{SerializePathParameter(serverKey, new PathParameterSpec("serverKey", "simple", false))}"), null);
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


    }
}
