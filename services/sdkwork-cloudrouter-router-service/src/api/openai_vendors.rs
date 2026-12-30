//! Cloud Router `GET /v1/vendors` extension of the OpenAI-compatible surface.
//!
//! Unlike the standard `GET /v1/models` (which lists the whole public
//! catalog), this endpoint returns the model providers the authenticated
//! gateway key can actually reach — derived from the key's account group
//! bindings and the callable upstream accounts — together with the models
//! available through each provider. Desktop clients such as Birdcoder use it
//! during deep link imports to write complete channel offerings (vendor +
//! models) without the user picking vendors by hand.

use std::collections::BTreeMap;
use std::sync::Arc;

use axum::extract::State;
use axum::http::{HeaderMap, StatusCode, Uri};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use sdkwork_cloudrouter_http::ApiKeyIdentity;

use crate::api::openai_contract::{
    OpenAiModelGroupResponse, OpenAiVendorListResponse, OpenAiVendorModelResponse,
    OpenAiVendorResponse,
};
use crate::api::openai_auth_token::validate_api_key_context_scope;
use crate::api::openai_error::openai_error;
use crate::application::{
    account_route_is_callable_for_group_with_mock, model_access_forbidden_reason_for_spellings,
    ApiKeyAuthenticator, ApiKeySecretHasher, AuthenticateApiKeyQuery, AuthenticatedApiKeyContext,
};
use crate::ports::{PricingCatalog, UpstreamAccountRouteCatalog};

type OpenAiResponseError = Box<Response>;

/// One vendor plus the models a gateway key can reach through it (pure data,
/// shared by the axum router and the edge synthetic response).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GatewayVendorModels {
    pub code: String,
    pub name: String,
    pub models: Vec<GatewayVendorModel>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GatewayVendorModel {
    pub id: String,
    pub display_name: String,
    pub context_tokens: Option<i64>,
    pub max_output_tokens: Option<i64>,
    /// Account groups that can serve this model.
    pub groups: Vec<GatewayModelGroup>,
}

/// One account group that can serve a model (open-api projection).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GatewayModelGroup {
    pub id: i64,
    pub code: String,
    pub name: String,
    pub is_default: bool,
    pub selected: bool,
    /// The group's sale multiplier ("倍率") as the catalog spells it.
    pub sale_multiplier: Option<String>,
}

struct OpenAiVendorsState<C> {
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
}

impl<C> Clone for OpenAiVendorsState<C> {
    fn clone(&self) -> Self {
        Self {
            catalog: Arc::clone(&self.catalog),
            api_key_hasher: Arc::clone(&self.api_key_hasher),
        }
    }
}

pub fn openai_vendors_router<C>(
    catalog: Arc<C>,
    api_key_hasher: Arc<dyn ApiKeySecretHasher + Send + Sync>,
) -> Router
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    Router::new()
        .route("/v1/vendors", get(list_vendors::<C>))
        .with_state(OpenAiVendorsState {
            catalog,
            api_key_hasher,
        })
}

async fn list_vendors<C>(
    State(state): State<OpenAiVendorsState<C>>,
    headers: HeaderMap,
    uri: Uri,
) -> Response
where
    C: UpstreamAccountRouteCatalog + Send + Sync + 'static,
{
    let identity = match ApiKeyIdentity::from_headers_and_uri(&headers, &uri) {
        Ok(identity) => identity,
        Err(error) => {
            return openai_error(
                StatusCode::BAD_REQUEST,
                "invalid_request",
                "invalid_request_error",
                error,
            );
        }
    };
    let context = match authenticate(&state, &identity) {
        Ok(context) => context,
        Err(response) => return *response,
    };
    let context = crate::api::openai_auth_token::apply_api_key_account_group_override(
        state.catalog.as_ref(),
        context,
        headers
            .get(crate::domain::ACCOUNT_GROUP_ROUTING_HEADER)
            .and_then(|value| value.to_str().ok()),
    );

    let allow_tenant_unified = crate::domain::is_auth_token_session_organization_login(
        context.api_key_id,
        &context.api_key_name_snapshot,
        context.organization_id,
    );
    let ok_key_supplier_id = state
        .catalog
        .find_api_key(context.api_key_id)
        .filter(|api_key| {
            api_key.tenant_id == context.tenant_id
                && api_key.organization_id == context.organization_id
                && api_key.user_id == context.user_id
        })
        .and_then(|api_key| crate::domain::ok_api_key_bound_upstream_id(&api_key.key_prefix));
    let data = list_group_scoped_vendors_for_subject_and_supplier(
        state.catalog.as_ref(),
        context.group_id,
        context.tenant_id,
        context.organization_id,
        allow_tenant_unified,
        ok_key_supplier_id,
    )
        .into_iter()
        .map(|vendor| OpenAiVendorResponse {
            code: vendor.code,
            name: vendor.name,
            models: vendor
                .models
                .into_iter()
                .map(|model| OpenAiVendorModelResponse {
                    id: model.id,
                    display_name: model.display_name,
                    context_tokens: model.context_tokens,
                    max_output_tokens: model.max_output_tokens,
                    groups: model
                        .groups
                        .into_iter()
                        .map(|group| OpenAiModelGroupResponse {
                            id: group.id.to_string(),
                            code: group.code,
                            name: group.name,
                            default_for_model: group.selected,
                            sale_multiplier: group.sale_multiplier,
                        })
                        .collect(),
                })
                .collect(),
        })
        .collect();
    Json(OpenAiVendorListResponse {
        object: "list".to_owned(),
        data,
    })
    .into_response()
}

/// Vendors and their models reachable for the given account group, mirroring
/// the routing path's scope: an upstream account counts when it is bound to
/// the group and callable (base URL + credential, healthy), and a model
/// counts when at least one of its upstream routes lands on such an account.
/// Models are grouped by their catalog vendor code; the vendor name comes
/// from the catalog and falls back to the code itself.
///
/// Each model also carries the account groups that can serve it, so a model
/// picker can show the caller's routable groups without a second round trip.
pub fn list_group_scoped_vendors<C>(
    catalog: &C,
    account_group_id: i64,
    tenant_id: i64,
    organization_id: i64,
) -> Vec<GatewayVendorModels>
where
    C: UpstreamAccountRouteCatalog,
{
    list_group_scoped_vendors_for_subject(
        catalog,
        account_group_id,
        tenant_id,
        organization_id,
        false,
    )
}

/// Variant of [`list_group_scoped_vendors`] that admits the verified tenant's
/// unified (`organization_id == 0`) routing group for an auth-token
/// `ORGANIZATION` login. The organization scope stays authoritative for all
/// billing and attribution; only the routing pool may fall back.
pub fn list_group_scoped_vendors_for_subject<C>(
    catalog: &C,
    account_group_id: i64,
    tenant_id: i64,
    organization_id: i64,
    allow_tenant_unified: bool,
) -> Vec<GatewayVendorModels>
where
    C: UpstreamAccountRouteCatalog,
{
    list_group_scoped_vendors_for_subject_and_supplier(
        catalog,
        account_group_id,
        tenant_id,
        organization_id,
        allow_tenant_unified,
        None,
    )
}

/// Variant of [`list_group_scoped_vendors_for_subject`] that narrows the
/// reachable accounts to the upstream supplier bound by an `ok-` API key.
/// `None` keeps the whole account group (standard keys and `ok-0-`).
pub fn list_group_scoped_vendors_for_subject_and_supplier<C>(
    catalog: &C,
    account_group_id: i64,
    tenant_id: i64,
    organization_id: i64,
    allow_tenant_unified: bool,
    supplier_id: Option<i64>,
) -> Vec<GatewayVendorModels>
where
    C: UpstreamAccountRouteCatalog,
{
    let Some(group) = catalog
        .list_upstream_account_groups()
        .into_iter()
        .find(|group| group.id == account_group_id)
    else {
        return Vec::new();
    };
    if !crate::domain::upstream_account_group_in_routing_scope(
        &group,
        tenant_id,
        organization_id,
        allow_tenant_unified,
    ) {
        tracing::warn!(
            account_group_id,
            group_tenant_id = group.tenant_id,
            group_organization_id = group.organization_id,
            tenant_id,
            organization_id,
            "vendor listing rejected: account group is outside the caller's resolved scope"
        );
        return Vec::new();
    }
    let callable_accounts = catalog
        .list_upstream_account_routes()
        .into_iter()
        .filter(|route| {
            supplier_id.is_none_or(|supplier_id| route.supplier_id == Some(supplier_id))
        })
        .filter(|route| {
            account_route_is_callable_for_group_with_mock(
                route,
                account_group_id,
                catalog.account_mock_enabled(route.account_id),
            )
        })
        .collect::<Vec<_>>();
    // 分组支持模型/禁止模型：不支持或禁止的模型不进入可见列表（与路由执行一致，
    // 避免向调用方暴露其分组无权使用的模型）。
    let model_access = catalog.account_group_model_access(account_group_id);
    // 分组支持范围（供应声明）：未声明的模型不进入可见列表，和路由执行
    // 的“固定分组不派发范围外模型”保持同一口径。
    let support_scope = catalog.account_group_support_scope(account_group_id);
    let callable_refs = callable_accounts.iter().collect::<Vec<_>>();
    let supplier_bound = supplier_id.is_some();
    let mut by_vendor: BTreeMap<String, (String, Vec<GatewayVendorModel>)> = BTreeMap::new();
    catalog.visit_models(None, &mut |model| {
        if supplier_bound
            && !catalog
                .list_model_upstream_routes(&model.model)
                .into_iter()
                .chain(catalog.list_model_upstream_routes(&model.catalog_key))
                .any(|route| {
                    callable_refs.iter().any(|candidate| {
                        candidate.account_id == route.account_id
                            && candidate.supplier_code == route.supplier_code
                    })
                })
        {
            return true;
        }
        if !crate::application::model_reachable_via_routes(catalog, model, account_group_id, &callable_refs) {
            return true;
        }
        if let Some(access) = model_access.as_ref() {
            let spellings = [model.model.clone(), model.catalog_key.clone()];
            if model_access_forbidden_reason_for_spellings(
                Some(&model.vendor_code),
                &spellings,
                access,
            )
            .is_some()
            {
                return true;
            }
        }
        if let Some(scope) = support_scope.as_ref() {
            if !scope.allows(&model.vendor_code, &model.model) {
                return true;
            }
        }
        let entry = by_vendor
            .entry(model.vendor_code.clone())
            .or_insert_with(|| {
                let name = catalog
                    .find_vendor(&model.vendor_code)
                    .map(|vendor| vendor.display_name.clone())
                    .unwrap_or_else(|| model.vendor_code.clone());
                (name, Vec::new())
            });
        let groups = crate::application::model_group_options_for_context(
            catalog,
            model,
            tenant_id,
            organization_id,
            None,
            Some(account_group_id),
        )
        .into_iter()
        .map(|group| GatewayModelGroup {
            id: group.group_id,
            code: group.group_code,
            name: group.group_name,
            is_default: group.is_default,
            selected: group.selected,
            sale_multiplier: group.sale_multiplier,
        })
        .collect();
        entry.1.push(GatewayVendorModel {
            id: model.model.clone(),
            display_name: model.display_name.clone(),
            context_tokens: model.context_tokens,
            max_output_tokens: model.max_output_tokens,
            groups,
        });
        true
    });
    by_vendor
        .into_iter()
        .map(|(code, (name, models))| GatewayVendorModels { code, name, models })
        .collect()
}

fn authenticate<C>(
    state: &OpenAiVendorsState<C>,
    identity: &ApiKeyIdentity,
) -> Result<AuthenticatedApiKeyContext, OpenAiResponseError>
where
    C: PricingCatalog + Send + Sync + 'static,
{
    let Some(credential_secret) = identity.credential_secret() else {
        return Err(Box::new(openai_error(
            StatusCode::UNAUTHORIZED,
            "invalid_api_key",
            "invalid_request_error",
            "missing api key credential",
        )));
    };
    let authenticator =
        ApiKeyAuthenticator::new(state.catalog.as_ref(), state.api_key_hasher.as_ref());
    let context = authenticator
        .authenticate(AuthenticateApiKeyQuery { credential_secret })
        .map_err(|_| {
            Box::new(openai_error(
                StatusCode::UNAUTHORIZED,
                "invalid_api_key",
                "invalid_request_error",
                "api key credential is invalid",
            ))
        })?;
    validate_api_key_context_scope(state.catalog.as_ref(), &context).map_err(|message| {
        Box::new(openai_error(
            StatusCode::FORBIDDEN,
            "invalid_api_key_scope",
            "invalid_request_error",
            message,
        ))
    })?;
    Ok(context)
}

#[cfg(test)]
mod list_group_scoped_vendors_tests {
    use super::list_group_scoped_vendors;
    use crate::domain::{
        AiModel, DecimalValue, ModelUpstreamRoute, ModelVendor, ModelVendorDefinition,
        UpstreamAccountGroup, UpstreamAccountRoute,
    };
    use crate::infrastructure::InMemoryPricingCatalog;
    use crate::ports::{AccountGroupModelAccess, VendorModelListEntry};

    fn catalog() -> InMemoryPricingCatalog {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.add_vendor(ModelVendorDefinition::new(
            "openai",
            ModelVendor::OpenAi,
            "OpenAI",
        ));
        catalog.add_model(AiModel::new(
            "gpt-4o-mini",
            "GPT-4o mini",
            "openai",
            vec!["chat"],
        ));
        catalog.add_model(AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]));
        catalog.add_upstream_account_group(UpstreamAccountGroup::new(
            10,
            "standard-group",
            "standard",
            DecimalValue::parse("1.100000").unwrap(),
        ));
        catalog.add_upstream_account_route(
            UpstreamAccountRoute::new("openai-supplier", 1001)
                .with_account_group_binding(10, 100, 100)
                .with_upstream_endpoint(Some("https://api.openai.com"), Some("cred:openai")),
        );
        for model in ["gpt-4o-mini", "gpt-4o"] {
            catalog.add_model_upstream_route(ModelUpstreamRoute::new(
                model,
                "openai-supplier",
                1001,
                model,
            ));
        }
        catalog
    }

    #[test]
    fn vendors_exclude_blacklisted_models() {
        let mut catalog = catalog();
        catalog.set_account_group_model_access(AccountGroupModelAccess {
            group_id: 10,
            blacklist: vec![VendorModelListEntry {
                vendor_code: "openai".to_owned(),
                models: vec!["gpt-4o-mini".to_owned()],
            }],
            whitelist: Vec::new(),
        });
        let vendors = list_group_scoped_vendors(&catalog, 10, 0, 0);
        assert_eq!(1, vendors.len());
        assert_eq!(
            vec!["gpt-4o"],
            vendors[0]
                .models
                .iter()
                .map(|model| model.id.as_str())
                .collect::<Vec<_>>()
        );
    }

    #[test]
    fn vendors_keep_whitelisted_models_only() {
        let mut catalog = catalog();
        catalog.set_account_group_model_access(AccountGroupModelAccess {
            group_id: 10,
            blacklist: Vec::new(),
            whitelist: vec![VendorModelListEntry {
                vendor_code: "openai".to_owned(),
                models: vec!["gpt-4o-mini".to_owned()],
            }],
        });
        let vendors = list_group_scoped_vendors(&catalog, 10, 0, 0);
        assert_eq!(1, vendors.len());
        assert_eq!(
            vec!["gpt-4o-mini"],
            vendors[0]
                .models
                .iter()
                .map(|model| model.id.as_str())
                .collect::<Vec<_>>()
        );
    }

    #[test]
    fn vendors_require_the_caller_scope_to_match_the_account_group_scope() {
        let catalog = catalog();
        assert!(!list_group_scoped_vendors(&catalog, 10, 0, 0).is_empty());
        assert!(list_group_scoped_vendors(&catalog, 10, 0, 5).is_empty());
    }

    #[test]
    fn vendors_unrestricted_groups_see_all_reachable_models() {
        let vendors = list_group_scoped_vendors(&catalog(), 10, 0, 0);
        assert_eq!(1, vendors.len());
        assert_eq!(2, vendors[0].models.len());
    }

    #[test]
    fn vendors_exclude_models_outside_support_scope() {
        use crate::domain::{AccountGroupSupportScope, SupportedModelEntry};
        let mut catalog = catalog();
        catalog.set_account_group_support_scope(
            10,
            AccountGroupSupportScope::new(
                &[],
                vec![SupportedModelEntry::new(
                    "openai",
                    vec!["gpt-4o".to_owned()],
                )],
            ),
        );
        let vendors = list_group_scoped_vendors(&catalog, 10, 0, 0);
        assert_eq!(1, vendors.len());
        assert_eq!(
            vec!["gpt-4o"],
            vendors[0]
                .models
                .iter()
                .map(|model| model.id.as_str())
                .collect::<Vec<_>>()
        );
    }

    #[test]
    fn ok_key_vendor_listing_only_exposes_its_bound_supplier_models() {
        use super::list_group_scoped_vendors_for_subject_and_supplier;
        let mut catalog = catalog();
        catalog.add_vendor(ModelVendorDefinition::new(
            "anthropic",
            ModelVendor::from_code("anthropic"),
            "Anthropic",
        ));
        catalog.add_model(AiModel::new(
            "claude-sonnet",
            "Claude Sonnet",
            "anthropic",
            vec!["chat"],
        ));
        catalog.add_upstream_account_route(
            UpstreamAccountRoute::new("anthropic-supplier", 1002)
                .with_supplier_id(702)
                .with_account_group_binding(10, 100, 100)
                .with_upstream_endpoint(Some("https://api.anthropic.com"), Some("cred:anthropic")),
        );
        catalog.add_upstream_account_route(
            UpstreamAccountRoute::new("openai-supplier", 1001)
                .with_supplier_id(701)
                .with_account_group_binding(10, 100, 100)
                .with_upstream_endpoint(Some("https://api.openai.com"), Some("cred:openai")),
        );
        catalog.add_model_upstream_route(ModelUpstreamRoute::new(
            "claude-sonnet",
            "anthropic-supplier",
            1002,
            "claude-sonnet",
        ));

        let openai_only =
            list_group_scoped_vendors_for_subject_and_supplier(&catalog, 10, 0, 0, false, Some(701));
        assert_eq!(1, openai_only.len());
        assert_eq!("openai", openai_only[0].code);
        let models = openai_only[0]
            .models
            .iter()
            .map(|model| model.id.as_str())
            .collect::<Vec<_>>();
        assert!(models.contains(&"gpt-4o"));
        assert!(!models.contains(&"claude-sonnet"));

        let anthropic_only =
            list_group_scoped_vendors_for_subject_and_supplier(&catalog, 10, 0, 0, false, Some(702));
        assert_eq!(1, anthropic_only.len());
        assert_eq!("anthropic", anthropic_only[0].code);

        let unbound = list_group_scoped_vendors_for_subject_and_supplier(
            &catalog, 10, 0, 0, false, None,
        );
        assert_eq!(2, unbound.len());
    }
}
