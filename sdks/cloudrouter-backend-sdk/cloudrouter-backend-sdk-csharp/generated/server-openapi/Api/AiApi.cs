using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Sdkwork.CloudRouter.Backend.Models;
using SdkHttpClient = Sdkwork.CloudRouter.Backend.Http.HttpClient;

namespace Sdkwork.CloudRouter.Backend.Api
{
    public class AiApi
    {
        private readonly SdkHttpClient _client;

        public AiApi(SdkHttpClient client)
        {
            _client = client;
        }

        /// <summary>
        /// List collection categories
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CollectionCategoriesListResult?> CollectionCategoriesListAsync(string? collectionKind = null, string? status = null, string? q = null, int? page = null, int? pageSize = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("collection_kind", collectionKind, "form", true, false, null),
                new QueryParameterSpec("status", status, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.CollectionCategoriesListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/ai/collection_categories"), queryString));
        }

        /// <summary>
        /// Create collection category
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CollectionCategoriesCreateResult?> CollectionCategoriesCreateAsync(Sdkwork.CloudRouter.Backend.Models.AiCollectionCategoryCreateRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.CollectionCategoriesCreateResult>(ApiPaths.BackendPath("/ai/collection_categories"), body, null, null, "application/json");
        }

        /// <summary>
        /// Initialize collection categories
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CollectionCategoriesDefaultsCreateResult?> CollectionCategoriesDefaultsCreateAsync()
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.CollectionCategoriesDefaultsCreateResult>(ApiPaths.BackendPath("/ai/collection_categories/defaults"), null);
        }

        /// <summary>
        /// Delete collection category
        /// </summary>
        public async Task CollectionCategoriesDeleteAsync(string categoryId)
        {
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/ai/collection_categories/{SerializePathParameter(categoryId, new PathParameterSpec("categoryId", "simple", false))}"));
        }

        /// <summary>
        /// Update collection category
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CollectionCategoriesUpdateResult?> CollectionCategoriesUpdateAsync(string categoryId, Sdkwork.CloudRouter.Backend.Models.AiCollectionCategoryUpdateRequest body)
        {
            return await _client.PatchAsync<Sdkwork.CloudRouter.Backend.Models.CollectionCategoriesUpdateResult>(ApiPaths.BackendPath($"/ai/collection_categories/{SerializePathParameter(categoryId, new PathParameterSpec("categoryId", "simple", false))}"), body, null, null, "application/json");
        }

        /// <summary>
        /// List collections
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CollectionsListResult?> CollectionsListAsync(string? collectionKind = null, string? categoryId = null, string? publishStatus = null, string? status = null, bool? featured = null, string? q = null, int? page = null, int? pageSize = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("collection_kind", collectionKind, "form", true, false, null),
                new QueryParameterSpec("category_id", categoryId, "form", true, false, null),
                new QueryParameterSpec("publish_status", publishStatus, "form", true, false, null),
                new QueryParameterSpec("status", status, "form", true, false, null),
                new QueryParameterSpec("featured", featured, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.CollectionsListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/ai/collections"), queryString));
        }

        /// <summary>
        /// Create collection
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CollectionsCreateResult?> CollectionsCreateAsync(Sdkwork.CloudRouter.Backend.Models.AiCollectionCreateRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.CollectionsCreateResult>(ApiPaths.BackendPath("/ai/collections"), body, null, null, "application/json");
        }

        /// <summary>
        /// Delete collection
        /// </summary>
        public async Task CollectionsDeleteAsync(string collectionId)
        {
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/ai/collections/{SerializePathParameter(collectionId, new PathParameterSpec("collectionId", "simple", false))}"));
        }

        /// <summary>
        /// Get collection
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CollectionsRetrieveResult?> CollectionsRetrieveAsync(string collectionId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.CollectionsRetrieveResult>(ApiPaths.BackendPath($"/ai/collections/{SerializePathParameter(collectionId, new PathParameterSpec("collectionId", "simple", false))}"));
        }

        /// <summary>
        /// Update collection
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CollectionsUpdateResult?> CollectionsUpdateAsync(string collectionId, Sdkwork.CloudRouter.Backend.Models.AiCollectionUpdateRequest body)
        {
            return await _client.PatchAsync<Sdkwork.CloudRouter.Backend.Models.CollectionsUpdateResult>(ApiPaths.BackendPath($"/ai/collections/{SerializePathParameter(collectionId, new PathParameterSpec("collectionId", "simple", false))}"), body, null, null, "application/json");
        }

        /// <summary>
        /// Replace collection items
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CollectionsItemsUpdateResult?> CollectionsItemsUpdateAsync(string collectionId, Sdkwork.CloudRouter.Backend.Models.AiCollectionItemsReplaceRequest body)
        {
            return await _client.PutAsync<Sdkwork.CloudRouter.Backend.Models.CollectionsItemsUpdateResult>(ApiPaths.BackendPath($"/ai/collections/{SerializePathParameter(collectionId, new PathParameterSpec("collectionId", "simple", false))}/items"), body, null, null, "application/json");
        }

        /// <summary>
        /// List collection releases
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CollectionsReleasesListResult?> CollectionsReleasesListAsync(string collectionId, int? page = null, int? pageSize = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.CollectionsReleasesListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath($"/ai/collections/{SerializePathParameter(collectionId, new PathParameterSpec("collectionId", "simple", false))}/releases"), queryString));
        }

        /// <summary>
        /// Update collection status
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.CollectionsStatusUpdateResult?> CollectionsStatusUpdateAsync(string collectionId, Sdkwork.CloudRouter.Backend.Models.AiCollectionStatusUpdateRequest body)
        {
            return await _client.PutAsync<Sdkwork.CloudRouter.Backend.Models.CollectionsStatusUpdateResult>(ApiPaths.BackendPath($"/ai/collections/{SerializePathParameter(collectionId, new PathParameterSpec("collectionId", "simple", false))}/status"), body, null, null, "application/json");
        }

        /// <summary>
        /// List upstream account group tags
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupTagsListResult?> UpstreamAccountGroupTagsListAsync(bool? includeDisabled = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("include_disabled", includeDisabled, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupTagsListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/ai/upstream_account_group_tags"), queryString));
        }

        /// <summary>
        /// Create upstream account group tag
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupTagsCreateResult?> UpstreamAccountGroupTagsCreateAsync(Sdkwork.CloudRouter.Backend.Models.CreateUpstreamAccountGroupTagRequest body, string idempotencyKey)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["Idempotency-Key"] = new HeaderParameterSpec(idempotencyKey, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupTagsCreateResult>(ApiPaths.BackendPath("/ai/upstream_account_group_tags"), body, null, requestHeaders, "application/json");
        }

        /// <summary>
        /// Delete upstream account group tag
        /// </summary>
        public async Task UpstreamAccountGroupTagsDeleteAsync(string accountGroupTagId, string ifMatch)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["If-Match"] = new HeaderParameterSpec(ifMatch, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/ai/upstream_account_group_tags/{SerializePathParameter(accountGroupTagId, new PathParameterSpec("accountGroupTagId", "simple", false))}"), null, requestHeaders);
        }

        /// <summary>
        /// Update upstream account group tag
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupTagsUpdateResult?> UpstreamAccountGroupTagsUpdateAsync(string accountGroupTagId, Sdkwork.CloudRouter.Backend.Models.UpdateUpstreamAccountGroupTagRequest body, string ifMatch)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["If-Match"] = new HeaderParameterSpec(ifMatch, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PatchAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupTagsUpdateResult>(ApiPaths.BackendPath($"/ai/upstream_account_group_tags/{SerializePathParameter(accountGroupTagId, new PathParameterSpec("accountGroupTagId", "simple", false))}"), body, null, requestHeaders, "application/json");
        }

        /// <summary>
        /// List upstream account groups
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsListResult?> UpstreamAccountGroupsListAsync(int? page = null, int? pageSize = null, string? q = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/ai/upstream_account_groups"), queryString));
        }

        /// <summary>
        /// Create upstream account group
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsCreateResult?> UpstreamAccountGroupsCreateAsync(Sdkwork.CloudRouter.Backend.Models.CreateUpstreamAccountGroupRequest body, string idempotencyKey)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["Idempotency-Key"] = new HeaderParameterSpec(idempotencyKey, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsCreateResult>(ApiPaths.BackendPath("/ai/upstream_account_groups"), body, null, requestHeaders, "application/json");
        }

        /// <summary>
        /// Preview upstream account group initialization
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsInitializationPreviewResult?> UpstreamAccountGroupsInitializationPreviewAsync(Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupInitializationPreviewRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsInitializationPreviewResult>(ApiPaths.BackendPath("/ai/upstream_account_groups/initialization_preview"), body, null, null, "application/json");
        }

        /// <summary>
        /// Initialize official upstream account groups
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsInitializeOfficialResult?> UpstreamAccountGroupsInitializeOfficialAsync(Sdkwork.CloudRouter.Backend.Models.InitializeOfficialUpstreamAccountGroupsRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsInitializeOfficialResult>(ApiPaths.BackendPath("/ai/upstream_account_groups/initialize_official"), body, null, null, "application/json");
        }

        /// <summary>
        /// Delete upstream account group
        /// </summary>
        public async Task UpstreamAccountGroupsDeleteAsync(string accountGroupId, string ifMatch)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["If-Match"] = new HeaderParameterSpec(ifMatch, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/ai/upstream_account_groups/{SerializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false))}"), null, requestHeaders);
        }

        /// <summary>
        /// Get upstream account group
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsRetrieveResult?> UpstreamAccountGroupsRetrieveAsync(string accountGroupId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsRetrieveResult>(ApiPaths.BackendPath($"/ai/upstream_account_groups/{SerializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false))}"));
        }

        /// <summary>
        /// Update upstream account group
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsUpdateResult?> UpstreamAccountGroupsUpdateAsync(string accountGroupId, Sdkwork.CloudRouter.Backend.Models.UpdateUpstreamAccountGroupRequest body, string ifMatch)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["If-Match"] = new HeaderParameterSpec(ifMatch, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PatchAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsUpdateResult>(ApiPaths.BackendPath($"/ai/upstream_account_groups/{SerializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false))}"), body, null, requestHeaders, "application/json");
        }

        /// <summary>
        /// List upstream account group members
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsMembersListResult?> UpstreamAccountGroupsMembersListAsync(string accountGroupId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsMembersListResult>(ApiPaths.BackendPath($"/ai/upstream_account_groups/{SerializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false))}/members"));
        }

        /// <summary>
        /// Update upstream account group members
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsMembersUpdateResult?> UpstreamAccountGroupsMembersUpdateAsync(string accountGroupId, Sdkwork.CloudRouter.Backend.Models.ReplaceUpstreamAccountGroupMembersRequest body, string ifMatch)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["If-Match"] = new HeaderParameterSpec(ifMatch, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PutAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsMembersUpdateResult>(ApiPaths.BackendPath($"/ai/upstream_account_groups/{SerializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false))}/members"), body, null, requestHeaders, "application/json");
        }

        /// <summary>
        /// List upstream account group prices
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsPricesListResult?> UpstreamAccountGroupsPricesListAsync(string accountGroupId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsPricesListResult>(ApiPaths.BackendPath($"/ai/upstream_account_groups/{SerializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false))}/prices"));
        }

        /// <summary>
        /// Update upstream account group prices
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsPricesUpdateResult?> UpstreamAccountGroupsPricesUpdateAsync(string accountGroupId, Sdkwork.CloudRouter.Backend.Models.ReplaceUpstreamAccountGroupResourcePricesRequest body, string ifMatch)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["If-Match"] = new HeaderParameterSpec(ifMatch, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PutAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsPricesUpdateResult>(ApiPaths.BackendPath($"/ai/upstream_account_groups/{SerializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false))}/prices"), body, null, requestHeaders, "application/json");
        }

        /// <summary>
        /// List upstream account group resources
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsResourcesListResult?> UpstreamAccountGroupsResourcesListAsync(string accountGroupId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsResourcesListResult>(ApiPaths.BackendPath($"/ai/upstream_account_groups/{SerializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false))}/resources"));
        }

        /// <summary>
        /// Update upstream account group resources
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsResourcesUpdateResult?> UpstreamAccountGroupsResourcesUpdateAsync(string accountGroupId, Sdkwork.CloudRouter.Backend.Models.ReplaceUpstreamAccountGroupResourcesRequest body, string ifMatch)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["If-Match"] = new HeaderParameterSpec(ifMatch, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PutAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsResourcesUpdateResult>(ApiPaths.BackendPath($"/ai/upstream_account_groups/{SerializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false))}/resources"), body, null, requestHeaders, "application/json");
        }

        /// <summary>
        /// Explain upstream account group route
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsExplainResult?> UpstreamAccountGroupsExplainAsync(string accountGroupId, Sdkwork.CloudRouter.Backend.Models.ExplainUpstreamAccountGroupRouteRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountGroupsExplainResult>(ApiPaths.BackendPath($"/ai/upstream_account_groups/{SerializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false))}/route_explain"), body, null, null, "application/json");
        }

        /// <summary>
        /// List upstream accounts
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsListResult?> UpstreamAccountsListAsync(int? page = null, int? pageSize = null, string? q = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/ai/upstream_accounts"), queryString));
        }

        /// <summary>
        /// Create upstream account
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsCreateResult?> UpstreamAccountsCreateAsync(Sdkwork.CloudRouter.Backend.Models.CreateUpstreamAccountRequest body, string idempotencyKey)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["Idempotency-Key"] = new HeaderParameterSpec(idempotencyKey, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsCreateResult>(ApiPaths.BackendPath("/ai/upstream_accounts"), body, null, requestHeaders, "application/json");
        }

        /// <summary>
        /// Discover upstream account models
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsDiscoverModelsResult?> UpstreamAccountsDiscoverModelsAsync(Sdkwork.CloudRouter.Backend.Models.DiscoverUpstreamAccountModelsRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsDiscoverModelsResult>(ApiPaths.BackendPath("/ai/upstream_accounts/discover_models"), body, null, null, "application/json");
        }

        /// <summary>
        /// Initialize default upstream accounts
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsInitializeDefaultsResult?> UpstreamAccountsInitializeDefaultsAsync(Sdkwork.CloudRouter.Backend.Models.InitializeDefaultUpstreamAccountsRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsInitializeDefaultsResult>(ApiPaths.BackendPath("/ai/upstream_accounts/initialize_defaults"), body, null, null, "application/json");
        }

        /// <summary>
        /// Delete upstream account
        /// </summary>
        public async Task UpstreamAccountsDeleteAsync(string accountId, string ifMatch)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["If-Match"] = new HeaderParameterSpec(ifMatch, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/ai/upstream_accounts/{SerializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false))}"), null, requestHeaders);
        }

        /// <summary>
        /// Get upstream account
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsRetrieveResult?> UpstreamAccountsRetrieveAsync(string accountId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsRetrieveResult>(ApiPaths.BackendPath($"/ai/upstream_accounts/{SerializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false))}"));
        }

        /// <summary>
        /// Update upstream account
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsUpdateResult?> UpstreamAccountsUpdateAsync(string accountId, Sdkwork.CloudRouter.Backend.Models.UpdateUpstreamAccountRequest body, string ifMatch)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["If-Match"] = new HeaderParameterSpec(ifMatch, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PatchAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsUpdateResult>(ApiPaths.BackendPath($"/ai/upstream_accounts/{SerializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false))}"), body, null, requestHeaders, "application/json");
        }

        /// <summary>
        /// List upstream account credentials
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsCredentialsListResult?> UpstreamAccountsCredentialsListAsync(string accountId, int? page = null, int? pageSize = null, string? q = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsCredentialsListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath($"/ai/upstream_accounts/{SerializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false))}/credentials"), queryString));
        }

        /// <summary>
        /// Create upstream account credential
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsCredentialsCreateResult?> UpstreamAccountsCredentialsCreateAsync(string accountId, Sdkwork.CloudRouter.Backend.Models.CreateUpstreamAccountCredentialRequest body, string idempotencyKey)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["Idempotency-Key"] = new HeaderParameterSpec(idempotencyKey, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsCredentialsCreateResult>(ApiPaths.BackendPath($"/ai/upstream_accounts/{SerializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false))}/credentials"), body, null, requestHeaders, "application/json");
        }

        /// <summary>
        /// Delete upstream account credential
        /// </summary>
        public async Task UpstreamAccountsCredentialsDeleteAsync(string accountId, string credentialId)
        {
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/ai/upstream_accounts/{SerializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false))}/credentials/{SerializePathParameter(credentialId, new PathParameterSpec("credentialId", "simple", false))}"));
        }

        /// <summary>
        /// Reactivate upstream account credential
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsCredentialsReactivateResult?> UpstreamAccountsCredentialsReactivateAsync(string accountId, string credentialId, Sdkwork.CloudRouter.Backend.Models.ReactivateUpstreamAccountCredentialRequest body, string idempotencyKey)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["Idempotency-Key"] = new HeaderParameterSpec(idempotencyKey, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsCredentialsReactivateResult>(ApiPaths.BackendPath($"/ai/upstream_accounts/{SerializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false))}/credentials/{SerializePathParameter(credentialId, new PathParameterSpec("credentialId", "simple", false))}/reactivate"), body, null, requestHeaders, "application/json");
        }

        /// <summary>
        /// Reveal upstream account credential secret
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsCredentialsSecretsRetrieveResult?> UpstreamAccountsCredentialsSecretsRetrieveAsync(string accountId, string credentialId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsCredentialsSecretsRetrieveResult>(ApiPaths.BackendPath($"/ai/upstream_accounts/{SerializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false))}/credentials/{SerializePathParameter(credentialId, new PathParameterSpec("credentialId", "simple", false))}/secret"));
        }

        /// <summary>
        /// List upstream account resources
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsResourcesListResult?> UpstreamAccountsResourcesListAsync(string accountId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsResourcesListResult>(ApiPaths.BackendPath($"/ai/upstream_accounts/{SerializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false))}/resources"));
        }

        /// <summary>
        /// Update upstream account resources
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsResourcesUpdateResult?> UpstreamAccountsResourcesUpdateAsync(string accountId, Sdkwork.CloudRouter.Backend.Models.ReplaceUpstreamAccountResourcesRequest body, string ifMatch)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["If-Match"] = new HeaderParameterSpec(ifMatch, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PutAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsResourcesUpdateResult>(ApiPaths.BackendPath($"/ai/upstream_accounts/{SerializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false))}/resources"), body, null, requestHeaders, "application/json");
        }

        /// <summary>
        /// Verify upstream account
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsVerifyResult?> UpstreamAccountsVerifyAsync(string accountId, Sdkwork.CloudRouter.Backend.Models.VerifyUpstreamAccountRequest body)
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamAccountsVerifyResult>(ApiPaths.BackendPath($"/ai/upstream_accounts/{SerializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false))}/verify"), body, null, null, "application/json");
        }

        /// <summary>
        /// List upstream resource catalog
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamResourceCatalogRetrieveResult?> UpstreamResourceCatalogRetrieveAsync()
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamResourceCatalogRetrieveResult>(ApiPaths.BackendPath("/ai/upstream_resource_catalog"));
        }

        /// <summary>
        /// List upstream suppliers
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersListResult?> UpstreamSuppliersListAsync(int? page = null, int? pageSize = null, string? q = null, string? vendorCode = null, string? supplierType = null)
        {
            var queryString = BuildQueryString(new[]
            {
                new QueryParameterSpec("page", page, "form", true, false, null),
                new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
                new QueryParameterSpec("q", q, "form", true, false, null),
                new QueryParameterSpec("vendor_code", vendorCode, "form", true, false, null),
                new QueryParameterSpec("supplier_type", supplierType, "form", true, false, null),
            });
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersListResult>(ApiPaths.AppendQueryString(ApiPaths.BackendPath("/ai/upstream_suppliers"), queryString));
        }

        /// <summary>
        /// Create upstream supplier
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersCreateResult?> UpstreamSuppliersCreateAsync(Sdkwork.CloudRouter.Backend.Models.CreateUpstreamSupplierRequest body, string idempotencyKey)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["Idempotency-Key"] = new HeaderParameterSpec(idempotencyKey, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersCreateResult>(ApiPaths.BackendPath("/ai/upstream_suppliers"), body, null, requestHeaders, "application/json");
        }

        /// <summary>
        /// Initialize upstream suppliers
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersInitializeResult?> UpstreamSuppliersInitializeAsync()
        {
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersInitializeResult>(ApiPaths.BackendPath("/ai/upstream_suppliers/initialize"), null);
        }

        /// <summary>
        /// Delete upstream supplier
        /// </summary>
        public async Task UpstreamSuppliersDeleteAsync(string supplierId, string ifMatch)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["If-Match"] = new HeaderParameterSpec(ifMatch, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            await _client.DeleteAsync<object>(ApiPaths.BackendPath($"/ai/upstream_suppliers/{SerializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false))}"), null, requestHeaders);
        }

        /// <summary>
        /// Get upstream supplier
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersRetrieveResult?> UpstreamSuppliersRetrieveAsync(string supplierId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersRetrieveResult>(ApiPaths.BackendPath($"/ai/upstream_suppliers/{SerializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false))}"));
        }

        /// <summary>
        /// Update upstream supplier
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersUpdateResult?> UpstreamSuppliersUpdateAsync(string supplierId, Sdkwork.CloudRouter.Backend.Models.UpdateUpstreamSupplierRequest body, string ifMatch)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["If-Match"] = new HeaderParameterSpec(ifMatch, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PatchAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersUpdateResult>(ApiPaths.BackendPath($"/ai/upstream_suppliers/{SerializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false))}"), body, null, requestHeaders, "application/json");
        }

        /// <summary>
        /// List upstream supplier auth methods
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersAuthMethodsListResult?> UpstreamSuppliersAuthMethodsListAsync(string supplierId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersAuthMethodsListResult>(ApiPaths.BackendPath($"/ai/upstream_suppliers/{SerializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false))}/auth_methods"));
        }

        /// <summary>
        /// Update upstream supplier auth methods
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersAuthMethodsUpdateResult?> UpstreamSuppliersAuthMethodsUpdateAsync(string supplierId, Sdkwork.CloudRouter.Backend.Models.ReplaceUpstreamSupplierAuthMethodsRequest body, string ifMatch)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["If-Match"] = new HeaderParameterSpec(ifMatch, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PutAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersAuthMethodsUpdateResult>(ApiPaths.BackendPath($"/ai/upstream_suppliers/{SerializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false))}/auth_methods"), body, null, requestHeaders, "application/json");
        }

        /// <summary>
        /// List upstream supplier endpoints
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersEndpointsListResult?> UpstreamSuppliersEndpointsListAsync(string supplierId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersEndpointsListResult>(ApiPaths.BackendPath($"/ai/upstream_suppliers/{SerializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false))}/endpoints"));
        }

        /// <summary>
        /// Update upstream supplier endpoints
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersEndpointsUpdateResult?> UpstreamSuppliersEndpointsUpdateAsync(string supplierId, Sdkwork.CloudRouter.Backend.Models.ReplaceUpstreamSupplierEndpointsRequest body, string ifMatch)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["If-Match"] = new HeaderParameterSpec(ifMatch, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PutAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersEndpointsUpdateResult>(ApiPaths.BackendPath($"/ai/upstream_suppliers/{SerializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false))}/endpoints"), body, null, requestHeaders, "application/json");
        }

        /// <summary>
        /// Get upstream supplier recharge
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersRechargeRetrieveResult?> UpstreamSuppliersRechargeRetrieveAsync(string supplierId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersRechargeRetrieveResult>(ApiPaths.BackendPath($"/ai/upstream_suppliers/{SerializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false))}/recharge"));
        }

        /// <summary>
        /// Create upstream supplier recharge order
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersRechargeOrdersCreateResult?> UpstreamSuppliersRechargeOrdersCreateAsync(string supplierId, Sdkwork.CloudRouter.Backend.Models.CreateUpstreamSupplierRechargeOrderRequest body, string idempotencyKey)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["Idempotency-Key"] = new HeaderParameterSpec(idempotencyKey, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PostAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersRechargeOrdersCreateResult>(ApiPaths.BackendPath($"/ai/upstream_suppliers/{SerializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false))}/recharge/orders"), body, null, requestHeaders, "application/json");
        }

        /// <summary>
        /// Get upstream supplier recharge order
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersRechargeOrdersRetrieveResult?> UpstreamSuppliersRechargeOrdersRetrieveAsync(string supplierId, string orderId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersRechargeOrdersRetrieveResult>(ApiPaths.BackendPath($"/ai/upstream_suppliers/{SerializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false))}/recharge/orders/{SerializePathParameter(orderId, new PathParameterSpec("orderId", "simple", false))}"));
        }

        /// <summary>
        /// List upstream supplier resources
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersResourcesListResult?> UpstreamSuppliersResourcesListAsync(string supplierId)
        {
            return await _client.GetAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersResourcesListResult>(ApiPaths.BackendPath($"/ai/upstream_suppliers/{SerializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false))}/resources"));
        }

        /// <summary>
        /// Update upstream supplier resources
        /// </summary>
        public async Task<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersResourcesUpdateResult?> UpstreamSuppliersResourcesUpdateAsync(string supplierId, Sdkwork.CloudRouter.Backend.Models.ReplaceUpstreamSupplierResourcesRequest body, string ifMatch)
        {
            var requestHeaders = BuildRequestHeaders(
                new Dictionary<string, HeaderParameterSpec>
                {
                    ["If-Match"] = new HeaderParameterSpec(ifMatch, "simple", false, null),
                },
                new Dictionary<string, HeaderParameterSpec>()
            );
            return await _client.PutAsync<Sdkwork.CloudRouter.Backend.Models.UpstreamSuppliersResourcesUpdateResult>(ApiPaths.BackendPath($"/ai/upstream_suppliers/{SerializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false))}/resources"), body, null, requestHeaders, "application/json");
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

        private sealed record HeaderParameterSpec(object? Value, string Style, bool Explode, string? ContentType);

        private static Dictionary<string, string>? BuildRequestHeaders(
            Dictionary<string, HeaderParameterSpec> headers,
            Dictionary<string, HeaderParameterSpec> cookies)
        {
            var requestHeaders = new Dictionary<string, string>();
            foreach (var item in headers)
            {
                var serialized = SerializeParameterValue(item.Value);
                if (serialized is not null)
                {
                    requestHeaders[item.Key] = serialized;
                }
            }

            var cookieHeader = BuildCookieHeader(cookies);
            if (!string.IsNullOrEmpty(cookieHeader))
            {
                requestHeaders["Cookie"] = requestHeaders.TryGetValue("Cookie", out var existing) && !string.IsNullOrEmpty(existing)
                    ? existing + "; " + cookieHeader
                    : cookieHeader;
            }

            return requestHeaders.Count == 0 ? null : requestHeaders;
        }

        private static string BuildCookieHeader(Dictionary<string, HeaderParameterSpec> cookies)
        {
            var pairs = new List<string>();
            foreach (var item in cookies)
            {
                var serialized = SerializeParameterValue(item.Value);
                if (serialized is not null)
                {
                    pairs.Add(Uri.EscapeDataString(item.Key) + "=" + Uri.EscapeDataString(serialized));
                }
            }
            return string.Join("; ", pairs);
        }

        private static string? SerializeParameterValue(HeaderParameterSpec? parameter)
        {
            var value = parameter?.Value;
            if (value is null)
            {
                return null;
            }
            if (!string.IsNullOrWhiteSpace(parameter!.ContentType))
            {
                return System.Text.Json.JsonSerializer.Serialize(value);
            }
            if (value is System.Collections.IEnumerable enumerable && value is not string)
            {
                var values = new List<string>();
                foreach (var item in enumerable)
                {
                    if (item is not null)
                    {
                        values.Add(item.ToString() ?? string.Empty);
                    }
                }
                return string.Join(",", values);
            }
            if (value is System.Collections.IDictionary dictionary)
            {
                var values = new List<string>();
                foreach (System.Collections.DictionaryEntry item in dictionary)
                {
                    if (item.Value is null)
                    {
                        continue;
                    }
                    if (parameter.Explode)
                    {
                        values.Add((item.Key.ToString() ?? string.Empty) + "=" + (item.Value.ToString() ?? string.Empty));
                    }
                    else
                    {
                        values.Add(item.Key.ToString() ?? string.Empty);
                        values.Add(item.Value.ToString() ?? string.Empty);
                    }
                }
                return string.Join(",", values);
            }
            return value.ToString();
        }
    }
}
