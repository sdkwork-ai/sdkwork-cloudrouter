package com.sdkwork.cloudrouter.backend.api;

import com.fasterxml.jackson.core.type.TypeReference;
import com.sdkwork.cloudrouter.backend.http.HttpClient;
import com.sdkwork.cloudrouter.backend.model.*;
import java.util.List;
import java.util.Map;

public class AiApi {
    private final HttpClient client;

    public AiApi(HttpClient client) {
        this.client = client;
    }

    /** List collection categories */
    public CollectionCategoriesListResult collectionCategoriesList(String collectionKind, String status, String q, Integer page, Integer pageSize) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("collection_kind", collectionKind, "form", true, false, null),
            new QueryParameterSpec("status", status, "form", true, false, null),
            new QueryParameterSpec("q", q, "form", true, false, null),
            new QueryParameterSpec("page", page, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/collection_categories"), query));
        return client.convertValue(raw, new TypeReference<CollectionCategoriesListResult>() {});
    }

    /** Create collection category */
    public CollectionCategoriesCreateResult collectionCategoriesCreate(AiCollectionCategoryCreateRequest body) throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/ai/collection_categories"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<CollectionCategoriesCreateResult>() {});
    }

    /** Initialize collection categories */
    public CollectionCategoriesDefaultsCreateResult collectionCategoriesDefaultsCreate() throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/ai/collection_categories/defaults"), null);
        return client.convertValue(raw, new TypeReference<CollectionCategoriesDefaultsCreateResult>() {});
    }

    /** Delete collection category */
    public Void collectionCategoriesDelete(String categoryId) throws Exception {
        client.delete(ApiPaths.backendPath("/ai/collection_categories/" + serializePathParameter(categoryId, new PathParameterSpec("categoryId", "simple", false)) + ""));
        return null;
    }

    /** Update collection category */
    public CollectionCategoriesUpdateResult collectionCategoriesUpdate(String categoryId, AiCollectionCategoryUpdateRequest body) throws Exception {
        Object raw = client.patch(ApiPaths.backendPath("/ai/collection_categories/" + serializePathParameter(categoryId, new PathParameterSpec("categoryId", "simple", false)) + ""), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<CollectionCategoriesUpdateResult>() {});
    }

    /** List collections */
    public CollectionsListResult collectionsList(String collectionKind, String categoryId, String publishStatus, String status, Boolean featured, String q, Integer page, Integer pageSize) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("collection_kind", collectionKind, "form", true, false, null),
            new QueryParameterSpec("category_id", categoryId, "form", true, false, null),
            new QueryParameterSpec("publish_status", publishStatus, "form", true, false, null),
            new QueryParameterSpec("status", status, "form", true, false, null),
            new QueryParameterSpec("featured", featured, "form", true, false, null),
            new QueryParameterSpec("q", q, "form", true, false, null),
            new QueryParameterSpec("page", page, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/collections"), query));
        return client.convertValue(raw, new TypeReference<CollectionsListResult>() {});
    }

    /** Create collection */
    public CollectionsCreateResult collectionsCreate(AiCollectionCreateRequest body) throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/ai/collections"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<CollectionsCreateResult>() {});
    }

    /** Delete collection */
    public Void collectionsDelete(String collectionId) throws Exception {
        client.delete(ApiPaths.backendPath("/ai/collections/" + serializePathParameter(collectionId, new PathParameterSpec("collectionId", "simple", false)) + ""));
        return null;
    }

    /** Get collection */
    public CollectionsRetrieveResult collectionsRetrieve(String collectionId) throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/ai/collections/" + serializePathParameter(collectionId, new PathParameterSpec("collectionId", "simple", false)) + ""));
        return client.convertValue(raw, new TypeReference<CollectionsRetrieveResult>() {});
    }

    /** Update collection */
    public CollectionsUpdateResult collectionsUpdate(String collectionId, AiCollectionUpdateRequest body) throws Exception {
        Object raw = client.patch(ApiPaths.backendPath("/ai/collections/" + serializePathParameter(collectionId, new PathParameterSpec("collectionId", "simple", false)) + ""), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<CollectionsUpdateResult>() {});
    }

    /** Replace collection items */
    public CollectionsItemsUpdateResult collectionsItemsUpdate(String collectionId, AiCollectionItemsReplaceRequest body) throws Exception {
        Object raw = client.put(ApiPaths.backendPath("/ai/collections/" + serializePathParameter(collectionId, new PathParameterSpec("collectionId", "simple", false)) + "/items"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<CollectionsItemsUpdateResult>() {});
    }

    /** List collection releases */
    public CollectionsReleasesListResult collectionsReleasesList(String collectionId, Integer page, Integer pageSize) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("page", page, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/collections/" + serializePathParameter(collectionId, new PathParameterSpec("collectionId", "simple", false)) + "/releases"), query));
        return client.convertValue(raw, new TypeReference<CollectionsReleasesListResult>() {});
    }

    /** Update collection status */
    public CollectionsStatusUpdateResult collectionsStatusUpdate(String collectionId, AiCollectionStatusUpdateRequest body) throws Exception {
        Object raw = client.put(ApiPaths.backendPath("/ai/collections/" + serializePathParameter(collectionId, new PathParameterSpec("collectionId", "simple", false)) + "/status"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<CollectionsStatusUpdateResult>() {});
    }

    /** List upstream account group tags */
    public UpstreamAccountGroupTagsListResult upstreamAccountGroupTagsList(Boolean includeDisabled) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("include_disabled", includeDisabled, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/upstream_account_group_tags"), query));
        return client.convertValue(raw, new TypeReference<UpstreamAccountGroupTagsListResult>() {});
    }

    /** Create upstream account group tag */
    public UpstreamAccountGroupTagsCreateResult upstreamAccountGroupTagsCreate(CreateUpstreamAccountGroupTagRequest body, String idempotencyKey) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("Idempotency-Key", new HeaderParameterSpec(idempotencyKey, "simple", false, null)),
                Map.of()
        );
        Object raw = client.post(ApiPaths.backendPath("/ai/upstream_account_group_tags"), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountGroupTagsCreateResult>() {});
    }

    /** Delete upstream account group tag */
    public Void upstreamAccountGroupTagsDelete(String accountGroupTagId, String ifMatch) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("If-Match", new HeaderParameterSpec(ifMatch, "simple", false, null)),
                Map.of()
        );
        client.delete(ApiPaths.backendPath("/ai/upstream_account_group_tags/" + serializePathParameter(accountGroupTagId, new PathParameterSpec("accountGroupTagId", "simple", false)) + ""), null, requestHeaders);
        return null;
    }

    /** Update upstream account group tag */
    public UpstreamAccountGroupTagsUpdateResult upstreamAccountGroupTagsUpdate(String accountGroupTagId, UpdateUpstreamAccountGroupTagRequest body, String ifMatch) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("If-Match", new HeaderParameterSpec(ifMatch, "simple", false, null)),
                Map.of()
        );
        Object raw = client.patch(ApiPaths.backendPath("/ai/upstream_account_group_tags/" + serializePathParameter(accountGroupTagId, new PathParameterSpec("accountGroupTagId", "simple", false)) + ""), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountGroupTagsUpdateResult>() {});
    }

    /** List upstream account groups */
    public UpstreamAccountGroupsListResult upstreamAccountGroupsList(Integer page, Integer pageSize, String q) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("page", page, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            new QueryParameterSpec("q", q, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/upstream_account_groups"), query));
        return client.convertValue(raw, new TypeReference<UpstreamAccountGroupsListResult>() {});
    }

    /** Create upstream account group */
    public UpstreamAccountGroupsCreateResult upstreamAccountGroupsCreate(CreateUpstreamAccountGroupRequest body, String idempotencyKey) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("Idempotency-Key", new HeaderParameterSpec(idempotencyKey, "simple", false, null)),
                Map.of()
        );
        Object raw = client.post(ApiPaths.backendPath("/ai/upstream_account_groups"), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountGroupsCreateResult>() {});
    }

    /** Preview upstream account group initialization */
    public UpstreamAccountGroupsInitializationPreviewResult upstreamAccountGroupsInitializationPreview(UpstreamAccountGroupInitializationPreviewRequest body) throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/ai/upstream_account_groups/initialization_preview"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountGroupsInitializationPreviewResult>() {});
    }

    /** Initialize official upstream account groups */
    public UpstreamAccountGroupsInitializeOfficialResult upstreamAccountGroupsInitializeOfficial(InitializeOfficialUpstreamAccountGroupsRequest body) throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/ai/upstream_account_groups/initialize_official"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountGroupsInitializeOfficialResult>() {});
    }

    /** Delete upstream account group */
    public Void upstreamAccountGroupsDelete(String accountGroupId, String ifMatch) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("If-Match", new HeaderParameterSpec(ifMatch, "simple", false, null)),
                Map.of()
        );
        client.delete(ApiPaths.backendPath("/ai/upstream_account_groups/" + serializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false)) + ""), null, requestHeaders);
        return null;
    }

    /** Get upstream account group */
    public UpstreamAccountGroupsRetrieveResult upstreamAccountGroupsRetrieve(String accountGroupId) throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/ai/upstream_account_groups/" + serializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false)) + ""));
        return client.convertValue(raw, new TypeReference<UpstreamAccountGroupsRetrieveResult>() {});
    }

    /** Update upstream account group */
    public UpstreamAccountGroupsUpdateResult upstreamAccountGroupsUpdate(String accountGroupId, UpdateUpstreamAccountGroupRequest body, String ifMatch) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("If-Match", new HeaderParameterSpec(ifMatch, "simple", false, null)),
                Map.of()
        );
        Object raw = client.patch(ApiPaths.backendPath("/ai/upstream_account_groups/" + serializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false)) + ""), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountGroupsUpdateResult>() {});
    }

    /** List upstream account group members */
    public UpstreamAccountGroupsMembersListResult upstreamAccountGroupsMembersList(String accountGroupId) throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/ai/upstream_account_groups/" + serializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false)) + "/members"));
        return client.convertValue(raw, new TypeReference<UpstreamAccountGroupsMembersListResult>() {});
    }

    /** Update upstream account group members */
    public UpstreamAccountGroupsMembersUpdateResult upstreamAccountGroupsMembersUpdate(String accountGroupId, ReplaceUpstreamAccountGroupMembersRequest body, String ifMatch) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("If-Match", new HeaderParameterSpec(ifMatch, "simple", false, null)),
                Map.of()
        );
        Object raw = client.put(ApiPaths.backendPath("/ai/upstream_account_groups/" + serializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false)) + "/members"), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountGroupsMembersUpdateResult>() {});
    }

    /** List upstream account group prices */
    public UpstreamAccountGroupsPricesListResult upstreamAccountGroupsPricesList(String accountGroupId) throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/ai/upstream_account_groups/" + serializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false)) + "/prices"));
        return client.convertValue(raw, new TypeReference<UpstreamAccountGroupsPricesListResult>() {});
    }

    /** Update upstream account group prices */
    public UpstreamAccountGroupsPricesUpdateResult upstreamAccountGroupsPricesUpdate(String accountGroupId, ReplaceUpstreamAccountGroupResourcePricesRequest body, String ifMatch) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("If-Match", new HeaderParameterSpec(ifMatch, "simple", false, null)),
                Map.of()
        );
        Object raw = client.put(ApiPaths.backendPath("/ai/upstream_account_groups/" + serializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false)) + "/prices"), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountGroupsPricesUpdateResult>() {});
    }

    /** List upstream account group resources */
    public UpstreamAccountGroupsResourcesListResult upstreamAccountGroupsResourcesList(String accountGroupId) throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/ai/upstream_account_groups/" + serializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false)) + "/resources"));
        return client.convertValue(raw, new TypeReference<UpstreamAccountGroupsResourcesListResult>() {});
    }

    /** Update upstream account group resources */
    public UpstreamAccountGroupsResourcesUpdateResult upstreamAccountGroupsResourcesUpdate(String accountGroupId, ReplaceUpstreamAccountGroupResourcesRequest body, String ifMatch) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("If-Match", new HeaderParameterSpec(ifMatch, "simple", false, null)),
                Map.of()
        );
        Object raw = client.put(ApiPaths.backendPath("/ai/upstream_account_groups/" + serializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false)) + "/resources"), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountGroupsResourcesUpdateResult>() {});
    }

    /** Explain upstream account group route */
    public UpstreamAccountGroupsExplainResult upstreamAccountGroupsExplain(String accountGroupId, ExplainUpstreamAccountGroupRouteRequest body) throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/ai/upstream_account_groups/" + serializePathParameter(accountGroupId, new PathParameterSpec("accountGroupId", "simple", false)) + "/route_explain"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountGroupsExplainResult>() {});
    }

    /** List upstream accounts */
    public UpstreamAccountsListResult upstreamAccountsList(Integer page, Integer pageSize, String q) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("page", page, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            new QueryParameterSpec("q", q, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/upstream_accounts"), query));
        return client.convertValue(raw, new TypeReference<UpstreamAccountsListResult>() {});
    }

    /** Create upstream account */
    public UpstreamAccountsCreateResult upstreamAccountsCreate(CreateUpstreamAccountRequest body, String idempotencyKey) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("Idempotency-Key", new HeaderParameterSpec(idempotencyKey, "simple", false, null)),
                Map.of()
        );
        Object raw = client.post(ApiPaths.backendPath("/ai/upstream_accounts"), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountsCreateResult>() {});
    }

    /** Discover upstream account models */
    public UpstreamAccountsDiscoverModelsResult upstreamAccountsDiscoverModels(DiscoverUpstreamAccountModelsRequest body) throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/ai/upstream_accounts/discover_models"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountsDiscoverModelsResult>() {});
    }

    /** Initialize default upstream accounts */
    public UpstreamAccountsInitializeDefaultsResult upstreamAccountsInitializeDefaults(InitializeDefaultUpstreamAccountsRequest body) throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/ai/upstream_accounts/initialize_defaults"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountsInitializeDefaultsResult>() {});
    }

    /** Delete upstream account */
    public Void upstreamAccountsDelete(String accountId, String ifMatch) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("If-Match", new HeaderParameterSpec(ifMatch, "simple", false, null)),
                Map.of()
        );
        client.delete(ApiPaths.backendPath("/ai/upstream_accounts/" + serializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false)) + ""), null, requestHeaders);
        return null;
    }

    /** Get upstream account */
    public UpstreamAccountsRetrieveResult upstreamAccountsRetrieve(String accountId) throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/ai/upstream_accounts/" + serializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false)) + ""));
        return client.convertValue(raw, new TypeReference<UpstreamAccountsRetrieveResult>() {});
    }

    /** Update upstream account */
    public UpstreamAccountsUpdateResult upstreamAccountsUpdate(String accountId, UpdateUpstreamAccountRequest body, String ifMatch) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("If-Match", new HeaderParameterSpec(ifMatch, "simple", false, null)),
                Map.of()
        );
        Object raw = client.patch(ApiPaths.backendPath("/ai/upstream_accounts/" + serializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false)) + ""), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountsUpdateResult>() {});
    }

    /** List upstream account credentials */
    public UpstreamAccountsCredentialsListResult upstreamAccountsCredentialsList(String accountId, Integer page, Integer pageSize, String q) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("page", page, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            new QueryParameterSpec("q", q, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/upstream_accounts/" + serializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false)) + "/credentials"), query));
        return client.convertValue(raw, new TypeReference<UpstreamAccountsCredentialsListResult>() {});
    }

    /** Create upstream account credential */
    public UpstreamAccountsCredentialsCreateResult upstreamAccountsCredentialsCreate(String accountId, CreateUpstreamAccountCredentialRequest body, String idempotencyKey) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("Idempotency-Key", new HeaderParameterSpec(idempotencyKey, "simple", false, null)),
                Map.of()
        );
        Object raw = client.post(ApiPaths.backendPath("/ai/upstream_accounts/" + serializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false)) + "/credentials"), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountsCredentialsCreateResult>() {});
    }

    /** Delete upstream account credential */
    public Void upstreamAccountsCredentialsDelete(String accountId, String credentialId) throws Exception {
        client.delete(ApiPaths.backendPath("/ai/upstream_accounts/" + serializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false)) + "/credentials/" + serializePathParameter(credentialId, new PathParameterSpec("credentialId", "simple", false)) + ""));
        return null;
    }

    /** Reactivate upstream account credential */
    public UpstreamAccountsCredentialsReactivateResult upstreamAccountsCredentialsReactivate(String accountId, String credentialId, ReactivateUpstreamAccountCredentialRequest body, String idempotencyKey) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("Idempotency-Key", new HeaderParameterSpec(idempotencyKey, "simple", false, null)),
                Map.of()
        );
        Object raw = client.post(ApiPaths.backendPath("/ai/upstream_accounts/" + serializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false)) + "/credentials/" + serializePathParameter(credentialId, new PathParameterSpec("credentialId", "simple", false)) + "/reactivate"), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountsCredentialsReactivateResult>() {});
    }

    /** Reveal upstream account credential secret */
    public UpstreamAccountsCredentialsSecretsRetrieveResult upstreamAccountsCredentialsSecretsRetrieve(String accountId, String credentialId) throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/ai/upstream_accounts/" + serializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false)) + "/credentials/" + serializePathParameter(credentialId, new PathParameterSpec("credentialId", "simple", false)) + "/secret"));
        return client.convertValue(raw, new TypeReference<UpstreamAccountsCredentialsSecretsRetrieveResult>() {});
    }

    /** List upstream account resources */
    public UpstreamAccountsResourcesListResult upstreamAccountsResourcesList(String accountId) throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/ai/upstream_accounts/" + serializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false)) + "/resources"));
        return client.convertValue(raw, new TypeReference<UpstreamAccountsResourcesListResult>() {});
    }

    /** Update upstream account resources */
    public UpstreamAccountsResourcesUpdateResult upstreamAccountsResourcesUpdate(String accountId, ReplaceUpstreamAccountResourcesRequest body, String ifMatch) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("If-Match", new HeaderParameterSpec(ifMatch, "simple", false, null)),
                Map.of()
        );
        Object raw = client.put(ApiPaths.backendPath("/ai/upstream_accounts/" + serializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false)) + "/resources"), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountsResourcesUpdateResult>() {});
    }

    /** Verify upstream account */
    public UpstreamAccountsVerifyResult upstreamAccountsVerify(String accountId, VerifyUpstreamAccountRequest body) throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/ai/upstream_accounts/" + serializePathParameter(accountId, new PathParameterSpec("accountId", "simple", false)) + "/verify"), body, null, null, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamAccountsVerifyResult>() {});
    }

    /** List upstream resource catalog */
    public UpstreamResourceCatalogRetrieveResult upstreamResourceCatalogRetrieve() throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/ai/upstream_resource_catalog"));
        return client.convertValue(raw, new TypeReference<UpstreamResourceCatalogRetrieveResult>() {});
    }

    /** List upstream suppliers */
    public UpstreamSuppliersListResult upstreamSuppliersList(Integer page, Integer pageSize, String q, String vendorCode, String supplierType) throws Exception {
        String query = buildQueryString(List.of(
            new QueryParameterSpec("page", page, "form", true, false, null),
            new QueryParameterSpec("page_size", pageSize, "form", true, false, null),
            new QueryParameterSpec("q", q, "form", true, false, null),
            new QueryParameterSpec("vendor_code", vendorCode, "form", true, false, null),
            new QueryParameterSpec("supplier_type", supplierType, "form", true, false, null)
        ));
        Object raw = client.get(ApiPaths.appendQueryString(ApiPaths.backendPath("/ai/upstream_suppliers"), query));
        return client.convertValue(raw, new TypeReference<UpstreamSuppliersListResult>() {});
    }

    /** Create upstream supplier */
    public UpstreamSuppliersCreateResult upstreamSuppliersCreate(CreateUpstreamSupplierRequest body, String idempotencyKey) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("Idempotency-Key", new HeaderParameterSpec(idempotencyKey, "simple", false, null)),
                Map.of()
        );
        Object raw = client.post(ApiPaths.backendPath("/ai/upstream_suppliers"), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamSuppliersCreateResult>() {});
    }

    /** Initialize upstream suppliers */
    public UpstreamSuppliersInitializeResult upstreamSuppliersInitialize() throws Exception {
        Object raw = client.post(ApiPaths.backendPath("/ai/upstream_suppliers/initialize"), null);
        return client.convertValue(raw, new TypeReference<UpstreamSuppliersInitializeResult>() {});
    }

    /** Delete upstream supplier */
    public Void upstreamSuppliersDelete(String supplierId, String ifMatch) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("If-Match", new HeaderParameterSpec(ifMatch, "simple", false, null)),
                Map.of()
        );
        client.delete(ApiPaths.backendPath("/ai/upstream_suppliers/" + serializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false)) + ""), null, requestHeaders);
        return null;
    }

    /** Get upstream supplier */
    public UpstreamSuppliersRetrieveResult upstreamSuppliersRetrieve(String supplierId) throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/ai/upstream_suppliers/" + serializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false)) + ""));
        return client.convertValue(raw, new TypeReference<UpstreamSuppliersRetrieveResult>() {});
    }

    /** Update upstream supplier */
    public UpstreamSuppliersUpdateResult upstreamSuppliersUpdate(String supplierId, UpdateUpstreamSupplierRequest body, String ifMatch) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("If-Match", new HeaderParameterSpec(ifMatch, "simple", false, null)),
                Map.of()
        );
        Object raw = client.patch(ApiPaths.backendPath("/ai/upstream_suppliers/" + serializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false)) + ""), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamSuppliersUpdateResult>() {});
    }

    /** List upstream supplier auth methods */
    public UpstreamSuppliersAuthMethodsListResult upstreamSuppliersAuthMethodsList(String supplierId) throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/ai/upstream_suppliers/" + serializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false)) + "/auth_methods"));
        return client.convertValue(raw, new TypeReference<UpstreamSuppliersAuthMethodsListResult>() {});
    }

    /** Update upstream supplier auth methods */
    public UpstreamSuppliersAuthMethodsUpdateResult upstreamSuppliersAuthMethodsUpdate(String supplierId, ReplaceUpstreamSupplierAuthMethodsRequest body, String ifMatch) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("If-Match", new HeaderParameterSpec(ifMatch, "simple", false, null)),
                Map.of()
        );
        Object raw = client.put(ApiPaths.backendPath("/ai/upstream_suppliers/" + serializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false)) + "/auth_methods"), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamSuppliersAuthMethodsUpdateResult>() {});
    }

    /** List upstream supplier endpoints */
    public UpstreamSuppliersEndpointsListResult upstreamSuppliersEndpointsList(String supplierId) throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/ai/upstream_suppliers/" + serializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false)) + "/endpoints"));
        return client.convertValue(raw, new TypeReference<UpstreamSuppliersEndpointsListResult>() {});
    }

    /** Update upstream supplier endpoints */
    public UpstreamSuppliersEndpointsUpdateResult upstreamSuppliersEndpointsUpdate(String supplierId, ReplaceUpstreamSupplierEndpointsRequest body, String ifMatch) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("If-Match", new HeaderParameterSpec(ifMatch, "simple", false, null)),
                Map.of()
        );
        Object raw = client.put(ApiPaths.backendPath("/ai/upstream_suppliers/" + serializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false)) + "/endpoints"), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamSuppliersEndpointsUpdateResult>() {});
    }

    /** Get upstream supplier recharge */
    public UpstreamSuppliersRechargeRetrieveResult upstreamSuppliersRechargeRetrieve(String supplierId) throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/ai/upstream_suppliers/" + serializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false)) + "/recharge"));
        return client.convertValue(raw, new TypeReference<UpstreamSuppliersRechargeRetrieveResult>() {});
    }

    /** Create upstream supplier recharge order */
    public UpstreamSuppliersRechargeOrdersCreateResult upstreamSuppliersRechargeOrdersCreate(String supplierId, CreateUpstreamSupplierRechargeOrderRequest body, String idempotencyKey) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("Idempotency-Key", new HeaderParameterSpec(idempotencyKey, "simple", false, null)),
                Map.of()
        );
        Object raw = client.post(ApiPaths.backendPath("/ai/upstream_suppliers/" + serializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false)) + "/recharge/orders"), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamSuppliersRechargeOrdersCreateResult>() {});
    }

    /** Get upstream supplier recharge order */
    public UpstreamSuppliersRechargeOrdersRetrieveResult upstreamSuppliersRechargeOrdersRetrieve(String supplierId, String orderId) throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/ai/upstream_suppliers/" + serializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false)) + "/recharge/orders/" + serializePathParameter(orderId, new PathParameterSpec("orderId", "simple", false)) + ""));
        return client.convertValue(raw, new TypeReference<UpstreamSuppliersRechargeOrdersRetrieveResult>() {});
    }

    /** List upstream supplier resources */
    public UpstreamSuppliersResourcesListResult upstreamSuppliersResourcesList(String supplierId) throws Exception {
        Object raw = client.get(ApiPaths.backendPath("/ai/upstream_suppliers/" + serializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false)) + "/resources"));
        return client.convertValue(raw, new TypeReference<UpstreamSuppliersResourcesListResult>() {});
    }

    /** Update upstream supplier resources */
    public UpstreamSuppliersResourcesUpdateResult upstreamSuppliersResourcesUpdate(String supplierId, ReplaceUpstreamSupplierResourcesRequest body, String ifMatch) throws Exception {
        Map<String, String> requestHeaders = buildRequestHeaders(
                Map.of("If-Match", new HeaderParameterSpec(ifMatch, "simple", false, null)),
                Map.of()
        );
        Object raw = client.put(ApiPaths.backendPath("/ai/upstream_suppliers/" + serializePathParameter(supplierId, new PathParameterSpec("supplierId", "simple", false)) + "/resources"), body, null, requestHeaders, "application/json");
        return client.convertValue(raw, new TypeReference<UpstreamSuppliersResourcesUpdateResult>() {});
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

    private record HeaderParameterSpec(Object value, String style, boolean explode, String contentType) {}

    private static Map<String, String> buildRequestHeaders(Map<String, HeaderParameterSpec> headers, Map<String, HeaderParameterSpec> cookies) throws Exception {
        Map<String, String> requestHeaders = new java.util.LinkedHashMap<>();
        for (Map.Entry<String, HeaderParameterSpec> entry : headers.entrySet()) {
            String serialized = serializeParameterValue(entry.getValue());
            if (serialized != null) {
                requestHeaders.put(entry.getKey(), serialized);
            }
        }

        String cookieHeader = buildCookieHeader(cookies);
        if (cookieHeader != null && !cookieHeader.isEmpty()) {
            requestHeaders.merge("Cookie", cookieHeader, (left, right) -> left + "; " + right);
        }

        return requestHeaders.isEmpty() ? null : requestHeaders;
    }

    private static String buildCookieHeader(Map<String, HeaderParameterSpec> cookies) throws Exception {
        java.util.List<String> pairs = new java.util.ArrayList<>();
        for (Map.Entry<String, HeaderParameterSpec> entry : cookies.entrySet()) {
            String serialized = serializeParameterValue(entry.getValue());
            if (serialized != null) {
                pairs.add(urlEncode(entry.getKey()) + "=" + urlEncode(serialized));
            }
        }
        return String.join("; ", pairs);
    }

    private static String serializeParameterValue(HeaderParameterSpec parameter) throws Exception {
        if (parameter == null || parameter.value() == null) {
            return null;
        }
        Object value = parameter.value();
        if (parameter.contentType() != null && !parameter.contentType().isBlank()) {
            return headerObjectMapper().writeValueAsString(value);
        }
        if (value instanceof Iterable<?> iterable) {
            java.util.List<String> values = new java.util.ArrayList<>();
            for (Object item : iterable) {
                if (item != null) {
                    values.add(String.valueOf(item));
                }
            }
            return String.join(",", values);
        }
        if (value instanceof Map<?, ?> map) {
            java.util.List<String> values = new java.util.ArrayList<>();
            map.forEach((key, item) -> {
                if (item == null) {
                    return;
                }
                if (parameter.explode()) {
                    values.add(String.valueOf(key) + "=" + String.valueOf(item));
                } else {
                    values.add(String.valueOf(key));
                    values.add(String.valueOf(item));
                }
            });
            return String.join(",", values);
        }
        return String.valueOf(value);
    }

    private static com.fasterxml.jackson.databind.ObjectMapper headerObjectMapper() {
        return new com.fasterxml.jackson.databind.ObjectMapper();
    }

    private static String urlEncode(String value) {
        return java.net.URLEncoder.encode(value, java.nio.charset.StandardCharsets.UTF_8);
    }
}
