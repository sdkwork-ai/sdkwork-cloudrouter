use std::sync::Arc;

use crate::api::base::{RequestHeaders};
use crate::api::paths::backend_path;
use crate::api::paths::append_query_string;
use crate::http::{SdkworkError, SdkworkHttpClient};
use crate::models::{AiCollection, AiCollectionCategory, AiCollectionCategoryCreateRequest, AiCollectionCategoryPage, AiCollectionCategoryUpdateRequest, AiCollectionCreateRequest, AiCollectionItemsReplaceRequest, AiCollectionPage, AiCollectionReleasePage, AiCollectionStatusUpdateRequest, AiCollectionUpdateRequest, CreateUpstreamAccountCredentialRequest, CreateUpstreamAccountGroupRequest, CreateUpstreamAccountRequest, CreateUpstreamSupplierRechargeOrderRequest, CreateUpstreamSupplierRequest, ExplainUpstreamAccountGroupRouteRequest, NoData, ReplaceUpstreamAccountGroupMembersRequest, ReplaceUpstreamAccountGroupResourcePricesRequest, ReplaceUpstreamAccountGroupResourcesRequest, ReplaceUpstreamAccountResourcesRequest, ReplaceUpstreamSupplierAuthMethodsRequest, ReplaceUpstreamSupplierEndpointsRequest, ReplaceUpstreamSupplierResourcesRequest, UpdateUpstreamAccountGroupRequest, UpdateUpstreamAccountRequest, UpdateUpstreamSupplierRequest, UpstreamAccount, UpstreamAccountCredential, UpstreamAccountCredentialListResponse, UpstreamAccountCredentialSecret, UpstreamAccountGroup, UpstreamAccountGroupListResponse, UpstreamAccountGroupMemberCollection, UpstreamAccountGroupMemberListResponse, UpstreamAccountGroupResourceCollection, UpstreamAccountGroupResourceListResponse, UpstreamAccountGroupResourcePriceCollection, UpstreamAccountGroupResourcePriceListResponse, UpstreamAccountGroupRouteExplanation, UpstreamAccountListResponse, UpstreamAccountResourceCollection, UpstreamAccountResourceListResponse, UpstreamAccountVerification, UpstreamRechargeOrder, UpstreamResourceCatalogResponse, UpstreamSupplier, UpstreamSupplierAuthMethodCollection, UpstreamSupplierAuthMethodListResponse, UpstreamSupplierEndpointCollection, UpstreamSupplierEndpointListResponse, UpstreamSupplierListResponse, UpstreamSupplierRechargeOverview, UpstreamSupplierResourceCollection, UpstreamSupplierResourceListResponse, VerifyUpstreamAccountRequest};

#[derive(Clone)]
pub struct AiApi {
    client: Arc<SdkworkHttpClient>,
}

impl AiApi {
    pub fn new(client: Arc<SdkworkHttpClient>) -> Self {
        Self { client }
    }

    /// List agent categories
    pub async fn agent_categories_list(&self) -> Result<NoData, SdkworkError> {
        let path = backend_path(&"/ai/agent_categories".to_string());
        self.client.get(&path, None, None).await
    }

    /// Upsert agent category
    pub async fn agent_categories_update(&self, category_code: &str) -> Result<NoData, SdkworkError> {
        let path = backend_path(&format!("/ai/agent_categories/{}", serialize_path_parameter(category_code, PathParameterSpec::new("categoryCode", "simple", false))));
        self.client.put(&path, Option::<&serde_json::Value>::None, None, None, None).await
    }

    /// List managed agents
    pub async fn agents_list(&self) -> Result<NoData, SdkworkError> {
        let path = backend_path(&"/ai/agents".to_string());
        self.client.get(&path, None, None).await
    }

    /// Create managed agent
    pub async fn agents_create(&self) -> Result<NoData, SdkworkError> {
        let path = backend_path(&"/ai/agents".to_string());
        self.client.post(&path, Option::<&serde_json::Value>::None, None, None, None).await
    }

    /// Retrieve managed agent
    pub async fn agents_retrieve(&self, agent_id: &str) -> Result<NoData, SdkworkError> {
        let path = backend_path(&format!("/ai/agents/{}", serialize_path_parameter(agent_id, PathParameterSpec::new("agentId", "simple", false))));
        self.client.get(&path, None, None).await
    }

    /// Update managed agent
    pub async fn agents_update(&self, agent_id: &str) -> Result<NoData, SdkworkError> {
        let path = backend_path(&format!("/ai/agents/{}", serialize_path_parameter(agent_id, PathParameterSpec::new("agentId", "simple", false))));
        self.client.patch(&path, Option::<&serde_json::Value>::None, None, None, None).await
    }

    /// Restore managed agent
    pub async fn agents_restore(&self, agent_id: &str) -> Result<NoData, SdkworkError> {
        let path = backend_path(&format!("/ai/agents/{}/restore", serialize_path_parameter(agent_id, PathParameterSpec::new("agentId", "simple", false))));
        self.client.post(&path, Option::<&serde_json::Value>::None, None, None, None).await
    }

    /// Update managed agent status
    pub async fn agents_status_create(&self, agent_id: &str) -> Result<NoData, SdkworkError> {
        let path = backend_path(&format!("/ai/agents/{}/status", serialize_path_parameter(agent_id, PathParameterSpec::new("agentId", "simple", false))));
        self.client.post(&path, Option::<&serde_json::Value>::None, None, None, None).await
    }

    /// List collection categories
    pub async fn collection_categories_list(&self, collection_kind: Option<&str>, status: Option<&str>, q: Option<&str>, page: Option<i64>, page_size: Option<i64>) -> Result<AiCollectionCategoryPage, SdkworkError> {
        let query = build_query_string(&[
            QueryParameterSpec::new("collection_kind", collection_kind, "form", true, false, None),
            QueryParameterSpec::new("status", status, "form", true, false, None),
            QueryParameterSpec::new("q", q, "form", true, false, None),
            QueryParameterSpec::new("page", page, "form", true, false, None),
            QueryParameterSpec::new("page_size", page_size, "form", true, false, None),
        ]);
        let path = append_query_string(backend_path(&"/ai/collection_categories".to_string()), &query);
        self.client.get(&path, None, None).await
    }

    /// Create collection category
    pub async fn collection_categories_create(&self, body: &AiCollectionCategoryCreateRequest) -> Result<AiCollectionCategory, SdkworkError> {
        let path = backend_path(&"/ai/collection_categories".to_string());
        self.client.post(&path, Some(body), None, None, Some("application/json")).await
    }

    /// Initialize collection categories
    pub async fn collection_categories_defaults_create(&self) -> Result<AiCollectionCategoryPage, SdkworkError> {
        let path = backend_path(&"/ai/collection_categories/defaults".to_string());
        self.client.post(&path, Option::<&serde_json::Value>::None, None, None, None).await
    }

    /// Delete collection category
    pub async fn collection_categories_delete(&self, category_id: &str) -> Result<(), SdkworkError> {
        let path = backend_path(&format!("/ai/collection_categories/{}", serialize_path_parameter(category_id, PathParameterSpec::new("categoryId", "simple", false))));
        self.client.delete(&path, None, None).await
    }

    /// Update collection category
    pub async fn collection_categories_update(&self, category_id: &str, body: &AiCollectionCategoryUpdateRequest) -> Result<AiCollectionCategory, SdkworkError> {
        let path = backend_path(&format!("/ai/collection_categories/{}", serialize_path_parameter(category_id, PathParameterSpec::new("categoryId", "simple", false))));
        self.client.patch(&path, Some(body), None, None, Some("application/json")).await
    }

    /// List collections
    pub async fn collections_list(&self, collection_kind: Option<&str>, category_id: Option<&str>, publish_status: Option<&str>, status: Option<&str>, featured: Option<bool>, q: Option<&str>, page: Option<i64>, page_size: Option<i64>) -> Result<AiCollectionPage, SdkworkError> {
        let query = build_query_string(&[
            QueryParameterSpec::new("collection_kind", collection_kind, "form", true, false, None),
            QueryParameterSpec::new("category_id", category_id, "form", true, false, None),
            QueryParameterSpec::new("publish_status", publish_status, "form", true, false, None),
            QueryParameterSpec::new("status", status, "form", true, false, None),
            QueryParameterSpec::new("featured", featured, "form", true, false, None),
            QueryParameterSpec::new("q", q, "form", true, false, None),
            QueryParameterSpec::new("page", page, "form", true, false, None),
            QueryParameterSpec::new("page_size", page_size, "form", true, false, None),
        ]);
        let path = append_query_string(backend_path(&"/ai/collections".to_string()), &query);
        self.client.get(&path, None, None).await
    }

    /// Create collection
    pub async fn collections_create(&self, body: &AiCollectionCreateRequest) -> Result<AiCollection, SdkworkError> {
        let path = backend_path(&"/ai/collections".to_string());
        self.client.post(&path, Some(body), None, None, Some("application/json")).await
    }

    /// Delete collection
    pub async fn collections_delete(&self, collection_id: &str) -> Result<(), SdkworkError> {
        let path = backend_path(&format!("/ai/collections/{}", serialize_path_parameter(collection_id, PathParameterSpec::new("collectionId", "simple", false))));
        self.client.delete(&path, None, None).await
    }

    /// Get collection
    pub async fn collections_retrieve(&self, collection_id: &str) -> Result<AiCollection, SdkworkError> {
        let path = backend_path(&format!("/ai/collections/{}", serialize_path_parameter(collection_id, PathParameterSpec::new("collectionId", "simple", false))));
        self.client.get(&path, None, None).await
    }

    /// Update collection
    pub async fn collections_update(&self, collection_id: &str, body: &AiCollectionUpdateRequest) -> Result<AiCollection, SdkworkError> {
        let path = backend_path(&format!("/ai/collections/{}", serialize_path_parameter(collection_id, PathParameterSpec::new("collectionId", "simple", false))));
        self.client.patch(&path, Some(body), None, None, Some("application/json")).await
    }

    /// Replace collection items
    pub async fn collections_items_update(&self, collection_id: &str, body: &AiCollectionItemsReplaceRequest) -> Result<AiCollection, SdkworkError> {
        let path = backend_path(&format!("/ai/collections/{}/items", serialize_path_parameter(collection_id, PathParameterSpec::new("collectionId", "simple", false))));
        self.client.put(&path, Some(body), None, None, Some("application/json")).await
    }

    /// List collection releases
    pub async fn collections_releases_list(&self, collection_id: &str, page: Option<i64>, page_size: Option<i64>) -> Result<AiCollectionReleasePage, SdkworkError> {
        let query = build_query_string(&[
            QueryParameterSpec::new("page", page, "form", true, false, None),
            QueryParameterSpec::new("page_size", page_size, "form", true, false, None),
        ]);
        let path = append_query_string(backend_path(&format!("/ai/collections/{}/releases", serialize_path_parameter(collection_id, PathParameterSpec::new("collectionId", "simple", false)))), &query);
        self.client.get(&path, None, None).await
    }

    /// Update collection status
    pub async fn collections_status_update(&self, collection_id: &str, body: &AiCollectionStatusUpdateRequest) -> Result<AiCollection, SdkworkError> {
        let path = backend_path(&format!("/ai/collections/{}/status", serialize_path_parameter(collection_id, PathParameterSpec::new("collectionId", "simple", false))));
        self.client.put(&path, Some(body), None, None, Some("application/json")).await
    }

    /// List plugin categories
    pub async fn plugin_categories_list(&self) -> Result<NoData, SdkworkError> {
        let path = backend_path(&"/ai/plugin_categories".to_string());
        self.client.get(&path, None, None).await
    }

    /// Upsert plugin category
    pub async fn plugin_categories_create(&self) -> Result<NoData, SdkworkError> {
        let path = backend_path(&"/ai/plugin_categories".to_string());
        self.client.post(&path, Option::<&serde_json::Value>::None, None, None, None).await
    }

    /// List plugins
    pub async fn plugins_list(&self) -> Result<NoData, SdkworkError> {
        let path = backend_path(&"/ai/plugins".to_string());
        self.client.get(&path, None, None).await
    }

    /// Create plugin
    pub async fn plugins_create(&self) -> Result<NoData, SdkworkError> {
        let path = backend_path(&"/ai/plugins".to_string());
        self.client.post(&path, Option::<&serde_json::Value>::None, None, None, None).await
    }

    /// Delete plugin
    pub async fn plugins_delete(&self, plugin_key: &str) -> Result<(), SdkworkError> {
        let path = backend_path(&format!("/ai/plugins/{}", serialize_path_parameter(plugin_key, PathParameterSpec::new("pluginKey", "simple", false))));
        self.client.delete(&path, None, None).await
    }

    /// Update plugin
    pub async fn plugins_update(&self, plugin_key: &str) -> Result<NoData, SdkworkError> {
        let path = backend_path(&format!("/ai/plugins/{}", serialize_path_parameter(plugin_key, PathParameterSpec::new("pluginKey", "simple", false))));
        self.client.put(&path, Option::<&serde_json::Value>::None, None, None, None).await
    }

    /// List skill capabilities
    pub async fn skill_capabilities_list(&self) -> Result<NoData, SdkworkError> {
        let path = backend_path(&"/ai/skill_capabilities".to_string());
        self.client.get(&path, None, None).await
    }

    /// Create skill capability
    pub async fn skill_capabilities_create(&self) -> Result<NoData, SdkworkError> {
        let path = backend_path(&"/ai/skill_capabilities".to_string());
        self.client.post(&path, Option::<&serde_json::Value>::None, None, None, None).await
    }

    /// Update skill capability
    pub async fn skill_capabilities_update(&self, capability_id: &str) -> Result<NoData, SdkworkError> {
        let path = backend_path(&format!("/ai/skill_capabilities/{}", serialize_path_parameter(capability_id, PathParameterSpec::new("capabilityId", "simple", false))));
        self.client.patch(&path, Option::<&serde_json::Value>::None, None, None, None).await
    }

    /// List managed skill categories
    pub async fn skills_categories_list(&self) -> Result<NoData, SdkworkError> {
        let path = backend_path(&"/ai/skill_categories".to_string());
        self.client.get(&path, None, None).await
    }

    /// Create skill category
    pub async fn skill_categories_create(&self) -> Result<NoData, SdkworkError> {
        let path = backend_path(&"/ai/skill_categories".to_string());
        self.client.post(&path, Option::<&serde_json::Value>::None, None, None, None).await
    }

    /// Update skill category
    pub async fn skill_categories_update(&self, category_id: &str) -> Result<NoData, SdkworkError> {
        let path = backend_path(&format!("/ai/skill_categories/{}", serialize_path_parameter(category_id, PathParameterSpec::new("categoryId", "simple", false))));
        self.client.patch(&path, Option::<&serde_json::Value>::None, None, None, None).await
    }

    /// List managed skill packages
    pub async fn skills_packages_list(&self) -> Result<NoData, SdkworkError> {
        let path = backend_path(&"/ai/skill_packages".to_string());
        self.client.get(&path, None, None).await
    }

    /// Create skill package
    pub async fn skill_packages_create(&self) -> Result<NoData, SdkworkError> {
        let path = backend_path(&"/ai/skill_packages".to_string());
        self.client.post(&path, Option::<&serde_json::Value>::None, None, None, None).await
    }

    /// Delete skill package
    pub async fn skill_packages_delete(&self, package_id: &str) -> Result<(), SdkworkError> {
        let path = backend_path(&format!("/ai/skill_packages/{}", serialize_path_parameter(package_id, PathParameterSpec::new("packageId", "simple", false))));
        self.client.delete(&path, None, None).await
    }

    /// Update skill package
    pub async fn skill_packages_update(&self, package_id: &str) -> Result<NoData, SdkworkError> {
        let path = backend_path(&format!("/ai/skill_packages/{}", serialize_path_parameter(package_id, PathParameterSpec::new("packageId", "simple", false))));
        self.client.patch(&path, Option::<&serde_json::Value>::None, None, None, None).await
    }

    /// List package artifacts
    pub async fn skill_packages_artifacts_list(&self, package_id: &str) -> Result<NoData, SdkworkError> {
        let path = backend_path(&format!("/ai/skill_packages/{}/artifacts", serialize_path_parameter(package_id, PathParameterSpec::new("packageId", "simple", false))));
        self.client.get(&path, None, None).await
    }

    /// Create skill artifact
    pub async fn skill_packages_artifacts_create(&self, package_id: &str) -> Result<NoData, SdkworkError> {
        let path = backend_path(&format!("/ai/skill_packages/{}/artifacts", serialize_path_parameter(package_id, PathParameterSpec::new("packageId", "simple", false))));
        self.client.post(&path, Option::<&serde_json::Value>::None, None, None, None).await
    }

    /// List upstream account groups
    pub async fn upstream_account_groups_list(&self, page: Option<i64>, page_size: Option<i64>, q: Option<&str>) -> Result<UpstreamAccountGroupListResponse, SdkworkError> {
        let query = build_query_string(&[
            QueryParameterSpec::new("page", page, "form", true, false, None),
            QueryParameterSpec::new("page_size", page_size, "form", true, false, None),
            QueryParameterSpec::new("q", q, "form", true, false, None),
        ]);
        let path = append_query_string(backend_path(&"/ai/upstream_account_groups".to_string()), &query);
        self.client.get(&path, None, None).await
    }

    /// Create upstream account group
    pub async fn upstream_account_groups_create(&self, body: &CreateUpstreamAccountGroupRequest, idempotency_key: &str) -> Result<UpstreamAccountGroup, SdkworkError> {
        let path = backend_path(&"/ai/upstream_account_groups".to_string());
        let headers = build_request_headers(
            &[
                ("Idempotency-Key", HeaderParameterSpec::new(idempotency_key, "simple", false, None)),
            ],
            &[],
        );
        self.client.post(&path, Some(body), None, headers.as_ref(), Some("application/json")).await
    }

    /// Delete upstream account group
    pub async fn upstream_account_groups_delete(&self, account_group_id: &str, if_match: &str) -> Result<(), SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_account_groups/{}", serialize_path_parameter(account_group_id, PathParameterSpec::new("accountGroupId", "simple", false))));
        let headers = build_request_headers(
            &[
                ("If-Match", HeaderParameterSpec::new(if_match, "simple", false, None)),
            ],
            &[],
        );
        self.client.delete(&path, None, headers.as_ref()).await
    }

    /// Get upstream account group
    pub async fn upstream_account_groups_retrieve(&self, account_group_id: &str) -> Result<UpstreamAccountGroup, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_account_groups/{}", serialize_path_parameter(account_group_id, PathParameterSpec::new("accountGroupId", "simple", false))));
        self.client.get(&path, None, None).await
    }

    /// Update upstream account group
    pub async fn upstream_account_groups_update(&self, account_group_id: &str, body: &UpdateUpstreamAccountGroupRequest, if_match: &str) -> Result<UpstreamAccountGroup, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_account_groups/{}", serialize_path_parameter(account_group_id, PathParameterSpec::new("accountGroupId", "simple", false))));
        let headers = build_request_headers(
            &[
                ("If-Match", HeaderParameterSpec::new(if_match, "simple", false, None)),
            ],
            &[],
        );
        self.client.patch(&path, Some(body), None, headers.as_ref(), Some("application/json")).await
    }

    /// List upstream account group members
    pub async fn upstream_account_groups_members_list(&self, account_group_id: &str) -> Result<UpstreamAccountGroupMemberListResponse, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_account_groups/{}/members", serialize_path_parameter(account_group_id, PathParameterSpec::new("accountGroupId", "simple", false))));
        self.client.get(&path, None, None).await
    }

    /// Update upstream account group members
    pub async fn upstream_account_groups_members_update(&self, account_group_id: &str, body: &ReplaceUpstreamAccountGroupMembersRequest, if_match: &str) -> Result<UpstreamAccountGroupMemberCollection, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_account_groups/{}/members", serialize_path_parameter(account_group_id, PathParameterSpec::new("accountGroupId", "simple", false))));
        let headers = build_request_headers(
            &[
                ("If-Match", HeaderParameterSpec::new(if_match, "simple", false, None)),
            ],
            &[],
        );
        self.client.put(&path, Some(body), None, headers.as_ref(), Some("application/json")).await
    }

    /// List upstream account group prices
    pub async fn upstream_account_groups_prices_list(&self, account_group_id: &str) -> Result<UpstreamAccountGroupResourcePriceListResponse, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_account_groups/{}/prices", serialize_path_parameter(account_group_id, PathParameterSpec::new("accountGroupId", "simple", false))));
        self.client.get(&path, None, None).await
    }

    /// Update upstream account group prices
    pub async fn upstream_account_groups_prices_update(&self, account_group_id: &str, body: &ReplaceUpstreamAccountGroupResourcePricesRequest, if_match: &str) -> Result<UpstreamAccountGroupResourcePriceCollection, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_account_groups/{}/prices", serialize_path_parameter(account_group_id, PathParameterSpec::new("accountGroupId", "simple", false))));
        let headers = build_request_headers(
            &[
                ("If-Match", HeaderParameterSpec::new(if_match, "simple", false, None)),
            ],
            &[],
        );
        self.client.put(&path, Some(body), None, headers.as_ref(), Some("application/json")).await
    }

    /// List upstream account group resources
    pub async fn upstream_account_groups_resources_list(&self, account_group_id: &str) -> Result<UpstreamAccountGroupResourceListResponse, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_account_groups/{}/resources", serialize_path_parameter(account_group_id, PathParameterSpec::new("accountGroupId", "simple", false))));
        self.client.get(&path, None, None).await
    }

    /// Update upstream account group resources
    pub async fn upstream_account_groups_resources_update(&self, account_group_id: &str, body: &ReplaceUpstreamAccountGroupResourcesRequest, if_match: &str) -> Result<UpstreamAccountGroupResourceCollection, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_account_groups/{}/resources", serialize_path_parameter(account_group_id, PathParameterSpec::new("accountGroupId", "simple", false))));
        let headers = build_request_headers(
            &[
                ("If-Match", HeaderParameterSpec::new(if_match, "simple", false, None)),
            ],
            &[],
        );
        self.client.put(&path, Some(body), None, headers.as_ref(), Some("application/json")).await
    }

    /// Explain upstream account group route
    pub async fn upstream_account_groups_explain(&self, account_group_id: &str, body: &ExplainUpstreamAccountGroupRouteRequest) -> Result<UpstreamAccountGroupRouteExplanation, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_account_groups/{}/route_explain", serialize_path_parameter(account_group_id, PathParameterSpec::new("accountGroupId", "simple", false))));
        self.client.post(&path, Some(body), None, None, Some("application/json")).await
    }

    /// List upstream accounts
    pub async fn upstream_accounts_list(&self, page: Option<i64>, page_size: Option<i64>, q: Option<&str>) -> Result<UpstreamAccountListResponse, SdkworkError> {
        let query = build_query_string(&[
            QueryParameterSpec::new("page", page, "form", true, false, None),
            QueryParameterSpec::new("page_size", page_size, "form", true, false, None),
            QueryParameterSpec::new("q", q, "form", true, false, None),
        ]);
        let path = append_query_string(backend_path(&"/ai/upstream_accounts".to_string()), &query);
        self.client.get(&path, None, None).await
    }

    /// Create upstream account
    pub async fn upstream_accounts_create(&self, body: &CreateUpstreamAccountRequest, idempotency_key: &str) -> Result<UpstreamAccount, SdkworkError> {
        let path = backend_path(&"/ai/upstream_accounts".to_string());
        let headers = build_request_headers(
            &[
                ("Idempotency-Key", HeaderParameterSpec::new(idempotency_key, "simple", false, None)),
            ],
            &[],
        );
        self.client.post(&path, Some(body), None, headers.as_ref(), Some("application/json")).await
    }

    /// Delete upstream account
    pub async fn upstream_accounts_delete(&self, account_id: &str, if_match: &str) -> Result<(), SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_accounts/{}", serialize_path_parameter(account_id, PathParameterSpec::new("accountId", "simple", false))));
        let headers = build_request_headers(
            &[
                ("If-Match", HeaderParameterSpec::new(if_match, "simple", false, None)),
            ],
            &[],
        );
        self.client.delete(&path, None, headers.as_ref()).await
    }

    /// Get upstream account
    pub async fn upstream_accounts_retrieve(&self, account_id: &str) -> Result<UpstreamAccount, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_accounts/{}", serialize_path_parameter(account_id, PathParameterSpec::new("accountId", "simple", false))));
        self.client.get(&path, None, None).await
    }

    /// Update upstream account
    pub async fn upstream_accounts_update(&self, account_id: &str, body: &UpdateUpstreamAccountRequest, if_match: &str) -> Result<UpstreamAccount, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_accounts/{}", serialize_path_parameter(account_id, PathParameterSpec::new("accountId", "simple", false))));
        let headers = build_request_headers(
            &[
                ("If-Match", HeaderParameterSpec::new(if_match, "simple", false, None)),
            ],
            &[],
        );
        self.client.patch(&path, Some(body), None, headers.as_ref(), Some("application/json")).await
    }

    /// List upstream account credentials
    pub async fn upstream_accounts_credentials_list(&self, account_id: &str, page: Option<i64>, page_size: Option<i64>, q: Option<&str>) -> Result<UpstreamAccountCredentialListResponse, SdkworkError> {
        let query = build_query_string(&[
            QueryParameterSpec::new("page", page, "form", true, false, None),
            QueryParameterSpec::new("page_size", page_size, "form", true, false, None),
            QueryParameterSpec::new("q", q, "form", true, false, None),
        ]);
        let path = append_query_string(backend_path(&format!("/ai/upstream_accounts/{}/credentials", serialize_path_parameter(account_id, PathParameterSpec::new("accountId", "simple", false)))), &query);
        self.client.get(&path, None, None).await
    }

    /// Create upstream account credential
    pub async fn upstream_accounts_credentials_create(&self, account_id: &str, body: &CreateUpstreamAccountCredentialRequest, idempotency_key: &str) -> Result<UpstreamAccountCredential, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_accounts/{}/credentials", serialize_path_parameter(account_id, PathParameterSpec::new("accountId", "simple", false))));
        let headers = build_request_headers(
            &[
                ("Idempotency-Key", HeaderParameterSpec::new(idempotency_key, "simple", false, None)),
            ],
            &[],
        );
        self.client.post(&path, Some(body), None, headers.as_ref(), Some("application/json")).await
    }

    /// Delete upstream account credential
    pub async fn upstream_accounts_credentials_delete(&self, account_id: &str, credential_id: &str) -> Result<(), SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_accounts/{}/credentials/{}", serialize_path_parameter(account_id, PathParameterSpec::new("accountId", "simple", false)), serialize_path_parameter(credential_id, PathParameterSpec::new("credentialId", "simple", false))));
        self.client.delete(&path, None, None).await
    }

    /// Reveal upstream account credential secret
    pub async fn upstream_accounts_credentials_secrets_retrieve(&self, account_id: &str, credential_id: &str) -> Result<UpstreamAccountCredentialSecret, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_accounts/{}/credentials/{}/secret", serialize_path_parameter(account_id, PathParameterSpec::new("accountId", "simple", false)), serialize_path_parameter(credential_id, PathParameterSpec::new("credentialId", "simple", false))));
        self.client.get(&path, None, None).await
    }

    /// List upstream account resources
    pub async fn upstream_accounts_resources_list(&self, account_id: &str) -> Result<UpstreamAccountResourceListResponse, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_accounts/{}/resources", serialize_path_parameter(account_id, PathParameterSpec::new("accountId", "simple", false))));
        self.client.get(&path, None, None).await
    }

    /// Update upstream account resources
    pub async fn upstream_accounts_resources_update(&self, account_id: &str, body: &ReplaceUpstreamAccountResourcesRequest, if_match: &str) -> Result<UpstreamAccountResourceCollection, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_accounts/{}/resources", serialize_path_parameter(account_id, PathParameterSpec::new("accountId", "simple", false))));
        let headers = build_request_headers(
            &[
                ("If-Match", HeaderParameterSpec::new(if_match, "simple", false, None)),
            ],
            &[],
        );
        self.client.put(&path, Some(body), None, headers.as_ref(), Some("application/json")).await
    }

    /// Verify upstream account
    pub async fn upstream_accounts_verify(&self, account_id: &str, body: &VerifyUpstreamAccountRequest) -> Result<UpstreamAccountVerification, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_accounts/{}/verify", serialize_path_parameter(account_id, PathParameterSpec::new("accountId", "simple", false))));
        self.client.post(&path, Some(body), None, None, Some("application/json")).await
    }

    /// List upstream resource catalog
    pub async fn upstream_resource_catalog_retrieve(&self) -> Result<UpstreamResourceCatalogResponse, SdkworkError> {
        let path = backend_path(&"/ai/upstream_resource_catalog".to_string());
        self.client.get(&path, None, None).await
    }

    /// List upstream suppliers
    pub async fn upstream_suppliers_list(&self, page: Option<i64>, page_size: Option<i64>, q: Option<&str>) -> Result<UpstreamSupplierListResponse, SdkworkError> {
        let query = build_query_string(&[
            QueryParameterSpec::new("page", page, "form", true, false, None),
            QueryParameterSpec::new("page_size", page_size, "form", true, false, None),
            QueryParameterSpec::new("q", q, "form", true, false, None),
        ]);
        let path = append_query_string(backend_path(&"/ai/upstream_suppliers".to_string()), &query);
        self.client.get(&path, None, None).await
    }

    /// Create upstream supplier
    pub async fn upstream_suppliers_create(&self, body: &CreateUpstreamSupplierRequest, idempotency_key: &str) -> Result<UpstreamSupplier, SdkworkError> {
        let path = backend_path(&"/ai/upstream_suppliers".to_string());
        let headers = build_request_headers(
            &[
                ("Idempotency-Key", HeaderParameterSpec::new(idempotency_key, "simple", false, None)),
            ],
            &[],
        );
        self.client.post(&path, Some(body), None, headers.as_ref(), Some("application/json")).await
    }

    /// Delete upstream supplier
    pub async fn upstream_suppliers_delete(&self, supplier_id: &str, if_match: &str) -> Result<(), SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_suppliers/{}", serialize_path_parameter(supplier_id, PathParameterSpec::new("supplierId", "simple", false))));
        let headers = build_request_headers(
            &[
                ("If-Match", HeaderParameterSpec::new(if_match, "simple", false, None)),
            ],
            &[],
        );
        self.client.delete(&path, None, headers.as_ref()).await
    }

    /// Get upstream supplier
    pub async fn upstream_suppliers_retrieve(&self, supplier_id: &str) -> Result<UpstreamSupplier, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_suppliers/{}", serialize_path_parameter(supplier_id, PathParameterSpec::new("supplierId", "simple", false))));
        self.client.get(&path, None, None).await
    }

    /// Update upstream supplier
    pub async fn upstream_suppliers_update(&self, supplier_id: &str, body: &UpdateUpstreamSupplierRequest, if_match: &str) -> Result<UpstreamSupplier, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_suppliers/{}", serialize_path_parameter(supplier_id, PathParameterSpec::new("supplierId", "simple", false))));
        let headers = build_request_headers(
            &[
                ("If-Match", HeaderParameterSpec::new(if_match, "simple", false, None)),
            ],
            &[],
        );
        self.client.patch(&path, Some(body), None, headers.as_ref(), Some("application/json")).await
    }

    /// List upstream supplier auth methods
    pub async fn upstream_suppliers_auth_methods_list(&self, supplier_id: &str) -> Result<UpstreamSupplierAuthMethodListResponse, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_suppliers/{}/auth_methods", serialize_path_parameter(supplier_id, PathParameterSpec::new("supplierId", "simple", false))));
        self.client.get(&path, None, None).await
    }

    /// Update upstream supplier auth methods
    pub async fn upstream_suppliers_auth_methods_update(&self, supplier_id: &str, body: &ReplaceUpstreamSupplierAuthMethodsRequest, if_match: &str) -> Result<UpstreamSupplierAuthMethodCollection, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_suppliers/{}/auth_methods", serialize_path_parameter(supplier_id, PathParameterSpec::new("supplierId", "simple", false))));
        let headers = build_request_headers(
            &[
                ("If-Match", HeaderParameterSpec::new(if_match, "simple", false, None)),
            ],
            &[],
        );
        self.client.put(&path, Some(body), None, headers.as_ref(), Some("application/json")).await
    }

    /// List upstream supplier endpoints
    pub async fn upstream_suppliers_endpoints_list(&self, supplier_id: &str) -> Result<UpstreamSupplierEndpointListResponse, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_suppliers/{}/endpoints", serialize_path_parameter(supplier_id, PathParameterSpec::new("supplierId", "simple", false))));
        self.client.get(&path, None, None).await
    }

    /// Update upstream supplier endpoints
    pub async fn upstream_suppliers_endpoints_update(&self, supplier_id: &str, body: &ReplaceUpstreamSupplierEndpointsRequest, if_match: &str) -> Result<UpstreamSupplierEndpointCollection, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_suppliers/{}/endpoints", serialize_path_parameter(supplier_id, PathParameterSpec::new("supplierId", "simple", false))));
        let headers = build_request_headers(
            &[
                ("If-Match", HeaderParameterSpec::new(if_match, "simple", false, None)),
            ],
            &[],
        );
        self.client.put(&path, Some(body), None, headers.as_ref(), Some("application/json")).await
    }

    /// Get upstream supplier recharge
    pub async fn upstream_suppliers_recharge_retrieve(&self, supplier_id: &str) -> Result<UpstreamSupplierRechargeOverview, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_suppliers/{}/recharge", serialize_path_parameter(supplier_id, PathParameterSpec::new("supplierId", "simple", false))));
        self.client.get(&path, None, None).await
    }

    /// Create upstream supplier recharge order
    pub async fn upstream_suppliers_recharge_orders_create(&self, supplier_id: &str, body: &CreateUpstreamSupplierRechargeOrderRequest, idempotency_key: &str) -> Result<UpstreamRechargeOrder, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_suppliers/{}/recharge/orders", serialize_path_parameter(supplier_id, PathParameterSpec::new("supplierId", "simple", false))));
        let headers = build_request_headers(
            &[
                ("Idempotency-Key", HeaderParameterSpec::new(idempotency_key, "simple", false, None)),
            ],
            &[],
        );
        self.client.post(&path, Some(body), None, headers.as_ref(), Some("application/json")).await
    }

    /// Get upstream supplier recharge order
    pub async fn upstream_suppliers_recharge_orders_retrieve(&self, supplier_id: &str, order_id: &str) -> Result<UpstreamRechargeOrder, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_suppliers/{}/recharge/orders/{}", serialize_path_parameter(supplier_id, PathParameterSpec::new("supplierId", "simple", false)), serialize_path_parameter(order_id, PathParameterSpec::new("orderId", "simple", false))));
        self.client.get(&path, None, None).await
    }

    /// List upstream supplier resources
    pub async fn upstream_suppliers_resources_list(&self, supplier_id: &str) -> Result<UpstreamSupplierResourceListResponse, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_suppliers/{}/resources", serialize_path_parameter(supplier_id, PathParameterSpec::new("supplierId", "simple", false))));
        self.client.get(&path, None, None).await
    }

    /// Update upstream supplier resources
    pub async fn upstream_suppliers_resources_update(&self, supplier_id: &str, body: &ReplaceUpstreamSupplierResourcesRequest, if_match: &str) -> Result<UpstreamSupplierResourceCollection, SdkworkError> {
        let path = backend_path(&format!("/ai/upstream_suppliers/{}/resources", serialize_path_parameter(supplier_id, PathParameterSpec::new("supplierId", "simple", false))));
        let headers = build_request_headers(
            &[
                ("If-Match", HeaderParameterSpec::new(if_match, "simple", false, None)),
            ],
            &[],
        );
        self.client.put(&path, Some(body), None, headers.as_ref(), Some("application/json")).await
    }

}

struct PathParameterSpec<'a> {
    name: &'a str,
    style: &'a str,
    explode: bool,
}

impl<'a> PathParameterSpec<'a> {
    fn new(name: &'a str, style: &'a str, explode: bool) -> Self {
        Self { name, style, explode }
    }
}

fn serialize_path_parameter<T: serde::Serialize>(value: T, spec: PathParameterSpec<'_>) -> String {
    let value = serde_json::to_value(value).unwrap_or(serde_json::Value::Null);
    if value.is_null() {
        return String::new();
    }
    let style = if spec.style.is_empty() { "simple" } else { spec.style };
    match value {
        serde_json::Value::Array(values) => serialize_path_array(spec.name, &values, style, spec.explode),
        serde_json::Value::Object(values) => serialize_path_object(spec.name, &values, style, spec.explode),
        value => format!("{}{}", path_primitive_prefix(spec.name, style), percent_encode(&primitive_to_string(&value))),
    }
}

fn serialize_path_array(name: &str, values: &[serde_json::Value], style: &str, explode: bool) -> String {
    let serialized = values
        .iter()
        .filter(|value| !value.is_null())
        .map(|value| percent_encode(&primitive_to_string(value)))
        .collect::<Vec<_>>();
    if serialized.is_empty() {
        return path_prefix(name, style);
    }
    if style == "matrix" {
        if explode {
            return serialized.iter().map(|item| format!(";{}={}", name, item)).collect::<Vec<_>>().join("");
        }
        return format!(";{}={}", name, serialized.join(","));
    }
    let separator = if explode { "." } else { "," };
    format!("{}{}", path_prefix(name, style), serialized.join(separator))
}

fn serialize_path_object(
    name: &str,
    values: &serde_json::Map<String, serde_json::Value>,
    style: &str,
    explode: bool,
) -> String {
    let mut entries = Vec::new();
    let mut exploded = Vec::new();
    for (key, value) in values {
        if value.is_null() {
            continue;
        }
        let escaped_key = percent_encode(key);
        let escaped_value = percent_encode(&primitive_to_string(value));
        if explode {
            if style == "matrix" {
                exploded.push(format!(";{}={}", escaped_key, escaped_value));
            } else {
                exploded.push(format!("{}={}", escaped_key, escaped_value));
            }
        } else {
            entries.push(escaped_key);
            entries.push(escaped_value);
        }
    }
    if style == "matrix" {
        if explode {
            return exploded.join("");
        }
        return format!(";{}={}", name, entries.join(","));
    }
    if explode {
        let separator = if style == "label" { "." } else { "," };
        return format!("{}{}", path_prefix(name, style), exploded.join(separator));
    }
    format!("{}{}", path_prefix(name, style), entries.join(","))
}

fn path_prefix(name: &str, style: &str) -> String {
    match style {
        "label" => ".".to_string(),
        "matrix" => format!(";{}", name),
        _ => String::new(),
    }
}

fn path_primitive_prefix(name: &str, style: &str) -> String {
    if style == "matrix" {
        format!(";{}=", name)
    } else {
        path_prefix(name, style)
    }
}

struct HeaderParameterSpec {
    value: serde_json::Value,
    explode: bool,
    content_type: Option<&'static str>,
}

impl HeaderParameterSpec {
    fn new<T: serde::Serialize>(
        value: T,
        _style: &'static str,
        explode: bool,
        content_type: Option<&'static str>,
    ) -> Self {
        Self {
            value: serde_json::to_value(value).unwrap_or(serde_json::Value::Null),
            explode,
            content_type,
        }
    }
}

fn build_request_headers(headers: &[(&str, HeaderParameterSpec)], cookies: &[(&str, HeaderParameterSpec)]) -> Option<RequestHeaders> {
    let mut request_headers = RequestHeaders::new();
    for (name, parameter) in headers {
        if let Some(value) = serialize_header_parameter(parameter) {
            request_headers.insert((*name).to_string(), value);
        }
    }

    let cookie_header = build_cookie_header(cookies);
    if !cookie_header.is_empty() {
        request_headers
            .entry("Cookie".to_string())
            .and_modify(|existing| {
                existing.push_str("; ");
                existing.push_str(&cookie_header);
            })
            .or_insert(cookie_header);
    }

    if request_headers.is_empty() {
        None
    } else {
        Some(request_headers)
    }
}

fn build_cookie_header(cookies: &[(&str, HeaderParameterSpec)]) -> String {
    cookies
        .iter()
        .filter_map(|(name, value)| {
            serialize_header_parameter(value)
                .map(|value| format!("{}={}", percent_encode(name), percent_encode(&value)))
        })
        .collect::<Vec<_>>()
        .join("; ")
}

fn serialize_header_parameter(parameter: &HeaderParameterSpec) -> Option<String> {
    if parameter.value.is_null() {
        return None;
    }
    if parameter.content_type.is_some() {
        return Some(parameter.value.to_string());
    }
    match &parameter.value {
        serde_json::Value::Null => None,
        serde_json::Value::String(value) => Some(value.clone()),
        serde_json::Value::Number(value) => Some(value.to_string()),
        serde_json::Value::Bool(value) => Some(value.to_string()),
        serde_json::Value::Array(values) => {
            let serialized = values
                .iter()
                .filter_map(serialize_json_value)
                .collect::<Vec<_>>();
            if serialized.is_empty() {
                None
            } else {
                Some(serialized.join(","))
            }
        }
        serde_json::Value::Object(values) => {
            let serialized = values
                .iter()
                .filter_map(|(key, value)| {
                    serialize_json_value(value).map(|serialized| {
                        if parameter.explode {
                            format!("{}={}", key, serialized)
                        } else {
                            format!("{},{}", key, serialized)
                        }
                    })
                })
                .collect::<Vec<_>>();
            if serialized.is_empty() {
                None
            } else {
                Some(serialized.join(","))
            }
        }
    }
}

fn serialize_json_value(value: &serde_json::Value) -> Option<String> {
    match value {
        serde_json::Value::Null => None,
        serde_json::Value::String(value) => Some(value.clone()),
        serde_json::Value::Number(value) => Some(value.to_string()),
        serde_json::Value::Bool(value) => Some(value.to_string()),
        other => Some(other.to_string()),
    }
}

struct QueryParameterSpec<'a> {
    name: &'a str,
    value: serde_json::Value,
    style: &'a str,
    explode: bool,
    allow_reserved: bool,
    content_type: Option<&'a str>,
}

impl<'a> QueryParameterSpec<'a> {
    fn new<T: serde::Serialize>(
        name: &'a str,
        value: T,
        style: &'a str,
        explode: bool,
        allow_reserved: bool,
        content_type: Option<&'a str>,
    ) -> Self {
        Self {
            name,
            value: serde_json::to_value(value).unwrap_or(serde_json::Value::Null),
            style,
            explode,
            allow_reserved,
            content_type,
        }
    }
}

fn build_query_string(parameters: &[QueryParameterSpec<'_>]) -> String {
    let mut pairs = Vec::new();
    for parameter in parameters {
        append_serialized_parameter(&mut pairs, parameter);
    }
    pairs.join("&")
}

fn append_serialized_parameter(pairs: &mut Vec<String>, parameter: &QueryParameterSpec<'_>) {
    if parameter.value.is_null() {
        return;
    }
    if parameter.content_type.is_some() {
        pairs.push(format!(
            "{}={}",
            percent_encode(parameter.name),
            encode_query_value(&parameter.value.to_string(), parameter.allow_reserved)
        ));
        return;
    }

    let style = if parameter.style.is_empty() { "form" } else { parameter.style };
    match &parameter.value {
        serde_json::Value::Array(values) => append_array_parameter(pairs, parameter.name, values, style, parameter.explode, parameter.allow_reserved),
        serde_json::Value::Object(values) if style == "deepObject" => append_deep_object_parameter(pairs, parameter.name, values, parameter.allow_reserved),
        serde_json::Value::Object(values) => append_object_parameter(pairs, parameter.name, values, style, parameter.explode, parameter.allow_reserved),
        value => pairs.push(format!("{}={}", percent_encode(parameter.name), encode_query_value(&primitive_to_string(value), parameter.allow_reserved))),
    }
}

fn append_array_parameter(
    pairs: &mut Vec<String>,
    name: &str,
    values: &[serde_json::Value],
    style: &str,
    explode: bool,
    allow_reserved: bool,
) {
    let serialized = values.iter().filter(|value| !value.is_null()).map(primitive_to_string).collect::<Vec<_>>();
    if serialized.is_empty() {
        return;
    }
    if style == "form" && explode {
        for item in serialized {
            pairs.push(format!("{}={}", percent_encode(name), encode_query_value(&item, allow_reserved)));
        }
        return;
    }
    pairs.push(format!("{}={}", percent_encode(name), encode_query_value(&serialized.join(","), allow_reserved)));
}

fn append_object_parameter(
    pairs: &mut Vec<String>,
    name: &str,
    values: &serde_json::Map<String, serde_json::Value>,
    style: &str,
    explode: bool,
    allow_reserved: bool,
) {
    let mut serialized = Vec::new();
    for (key, value) in values {
        if value.is_null() {
            continue;
        }
        if style == "form" && explode {
            pairs.push(format!("{}={}", percent_encode(key), encode_query_value(&primitive_to_string(value), allow_reserved)));
        } else {
            serialized.push(key.clone());
            serialized.push(primitive_to_string(value));
        }
    }
    if !serialized.is_empty() {
        pairs.push(format!("{}={}", percent_encode(name), encode_query_value(&serialized.join(","), allow_reserved)));
    }
}

fn append_deep_object_parameter(
    pairs: &mut Vec<String>,
    name: &str,
    values: &serde_json::Map<String, serde_json::Value>,
    allow_reserved: bool,
) {
    for (key, value) in values {
        if !value.is_null() {
            pairs.push(format!("{}={}", percent_encode(&format!("{}[{}]", name, key)), encode_query_value(&primitive_to_string(value), allow_reserved)));
        }
    }
}

fn encode_query_value(value: &str, allow_reserved: bool) -> String {
    let mut encoded = percent_encode(value);
    if !allow_reserved {
        return encoded;
    }
    for (escaped, reserved) in [
        ("%3A", ":"), ("%2F", "/"), ("%3F", "?"), ("%23", "#"),
        ("%5B", "["), ("%5D", "]"), ("%40", "@"), ("%21", "!"),
        ("%24", "$"), ("%26", "&"), ("%27", "'"), ("%28", "("),
        ("%29", ")"), ("%2A", "*"), ("%2B", "+"), ("%2C", ","),
        ("%3B", ";"), ("%3D", "="),
    ] {
        encoded = encoded.replace(escaped, reserved);
    }
    encoded
}

fn primitive_to_string(value: &serde_json::Value) -> String {
    match value {
        serde_json::Value::String(value) => value.clone(),
        serde_json::Value::Number(value) => value.to_string(),
        serde_json::Value::Bool(value) => value.to_string(),
        other => other.to_string(),
    }
}

fn percent_encode(value: &str) -> String {
    value
        .bytes()
        .flat_map(|byte| match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                vec![byte as char]
            }
            _ => format!("%{:02X}", byte).chars().collect(),
        })
        .collect()
}
