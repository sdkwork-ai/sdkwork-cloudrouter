//! Model → account-group membership and the console's modality/vendor/model
//! group catalog.
//!
//! One question powers three surfaces:
//!
//! * the open-api `GET /v1/models/{model}/groups` extension and the `groups`
//!   field of `GET /v1/vendors`;
//! * the app-api console catalog (modality → vendor → model → groups) that the
//!   default-group page renders;
//! * the account-route selector's own group/model intersection.
//!
//! They must agree, so the membership rule lives here once:
//!
//! > A group **supports** a model when the group has at least one callable
//! > upstream account (bound to the group, base URL + credential, healthy), an
//! > upstream model route for that model lands on one of those accounts, the
//! > group's model access policy does not forbid it, and its declared support
//! > scope covers the model (the same conditions the route selector screens
//! > at dispatch time, so listings never promise a group routing cannot use).
//!
//! [`ModelGroupRoutingIndex`] pre-computes the callable accounts per group once
//! so listing a whole catalog does not rescan every route for every model.

use std::collections::HashMap;

use crate::domain::{
    account_group_can_serve_modality, select_session_account_group_with_user_routing,
    AccountGroupModalityScope, AccountGroupRouteScope, AiModel, ModelGroupCatalogModality,
    ModelGroupCatalogModel, ModelGroupCatalogVendor, ModelGroupOption, SessionAccountGroup,
    SessionAccountGroupModality, UpstreamAccountRoute, UserAccountGroupRoute,
};
use crate::ports::{AccountGroupModelAccess, UpstreamAccountRouteCatalog};

/// Pre-computed group membership for one catalog snapshot.
pub struct ModelGroupRoutingIndex {
    groups: Vec<SessionAccountGroup>,
    /// All upstream account routes of the snapshot (owned, so the per-group
    /// callable lists can be index slices instead of cloned routes).
    routes: Vec<UpstreamAccountRoute>,
    /// `group id → indices into `routes` of callable accounts for the group.
    callable_accounts: HashMap<i64, Vec<usize>>,
    model_access: HashMap<i64, AccountGroupModelAccess>,
    /// Per-group support declaration (`supported_vendors`/`supported_models`),
    /// precomputed like `model_access` so membership checks stay hash lookups.
    /// A group absent here declared nothing (unconstrained).
    support_scopes: HashMap<i64, crate::domain::AccountGroupSupportScope>,
    user_routes: Vec<UserAccountGroupRoute>,
}

impl ModelGroupRoutingIndex {
    /// Builds the index from the current snapshot.
    pub fn build<C>(catalog: &C) -> Self
    where
        C: UpstreamAccountRouteCatalog + ?Sized,
    {
        Self::build_with_user_routes(catalog, catalog.list_user_account_group_routes())
    }

    /// Builds the index from the current snapshot but uses freshly persisted
    /// user rules instead of the snapshot's copy. The console uses this so a
    /// saved default is reflected immediately, before the routing snapshot
    /// refresh picks it up for traffic.
    pub fn build_with_user_routes<C>(catalog: &C, user_routes: Vec<UserAccountGroupRoute>) -> Self
    where
        C: UpstreamAccountRouteCatalog + ?Sized,
    {
        let groups = catalog.list_session_account_groups();
        let routes = catalog.list_upstream_account_routes();
        let mut callable_accounts: HashMap<i64, Vec<usize>> = HashMap::new();
        for (index, route) in routes.iter().enumerate() {
            if !route_is_callable_with_mock(route, catalog.account_mock_enabled(route.account_id)) {
                continue;
            }
            for binding in &route.account_group_bindings {
                callable_accounts
                    .entry(binding.account_group_id)
                    .or_default()
                    .push(index);
            }
        }
        let model_access = groups
            .iter()
            .filter_map(|group| {
                catalog
                    .account_group_model_access(group.group.id)
                    .map(|access| (group.group.id, access))
            })
            .collect();
        let support_scopes = groups
            .iter()
            .filter_map(|group| {
                catalog
                    .account_group_support_scope(group.group.id)
                    .map(|scope| (group.group.id, scope))
            })
            .collect();
        Self {
            groups,
            routes,
            callable_accounts,
            model_access,
            support_scopes,
            user_routes,
        }
    }

    pub fn groups(&self) -> &[SessionAccountGroup] {
        &self.groups
    }

    /// Groups that can serve `model` and are visible to
    /// `(tenant_id, organization_id)`, with `selected` set for the caller's
    /// effective default when `user_id` is provided.
    pub fn groups_for_model<C>(
        &self,
        catalog: &C,
        model: &AiModel,
        tenant_id: i64,
        organization_id: i64,
        user_id: Option<i64>,
        modality: Option<SessionAccountGroupModality>,
    ) -> Vec<ModelGroupOption>
    where
        C: UpstreamAccountRouteCatalog + ?Sized,
    {
        self.groups_for_model_with_effective_default(
            catalog,
            model,
            tenant_id,
            organization_id,
            user_id,
            modality,
        )
        .0
    }

    /// Like [`Self::groups_for_model`], but also returns the effective explicit
    /// default `(ids, source)` from the same support pass. The support check
    /// (modality + access policy + declared scope + account reachability) is
    /// the expensive part and must run once per group per model: the console
    /// catalog previously recomputed it a second time via
    /// [`Self::effective_default`] just to recover the default's source.
    pub fn groups_for_model_with_effective_default<C>(
        &self,
        catalog: &C,
        model: &AiModel,
        tenant_id: i64,
        organization_id: i64,
        user_id: Option<i64>,
        modality: Option<SessionAccountGroupModality>,
    ) -> (Vec<ModelGroupOption>, Option<(Vec<i64>, String)>)
    where
        C: UpstreamAccountRouteCatalog + ?Sized,
    {
        self.groups_for_model_with_effective_default_and_scope(
            catalog,
            model,
            tenant_id,
            organization_id,
            user_id,
            modality,
            false,
        )
    }

    /// Variant of [`Self::groups_for_model_with_effective_default`] for the
    /// open-api auth-token `ORGANIZATION` enterprise-subscription profile: when
    /// `allow_tenant_unified` is true the verified tenant's unified
    /// (`organization_id == 0`) groups are the only routing tier. Organization
    /// groups are reserved for `ok-` API keys and are excluded from this
    /// profile.
    pub fn groups_for_model_with_effective_default_and_scope<C>(
        &self,
        catalog: &C,
        model: &AiModel,
        tenant_id: i64,
        organization_id: i64,
        user_id: Option<i64>,
        modality: Option<SessionAccountGroupModality>,
        allow_tenant_unified: bool,
    ) -> (Vec<ModelGroupOption>, Option<(Vec<i64>, String)>)
    where
        C: UpstreamAccountRouteCatalog + ?Sized,
    {
        let supported: Vec<&SessionAccountGroup> = self
            .groups
            .iter()
            .filter(|group| self.group_supports_model(catalog, group, model))
            .filter(|group| {
                crate::domain::upstream_account_group_in_routing_scope(
                    &group.group,
                    tenant_id,
                    organization_id,
                    allow_tenant_unified,
                )
            })
            .collect();
        let supported_ids: Vec<i64> = supported.iter().map(|group| group.group.id).collect();
        let effective = user_id.and_then(|user_id| {
            // User rules are stored under the verified login organization while
            // the supported set only contains the tenant-unified group ids for
            // this profile; a rule naming an organization-owned group is
            // therefore excluded by the supported-id filter.
            self.effective_default_with_supported_ids(
                model,
                tenant_id,
                organization_id,
                user_id,
                &supported_ids,
            )
        });
        let default_group_ids: &[i64] = effective
            .as_ref()
            .map(|(ids, _)| ids.as_slice())
            .unwrap_or(&[]);
        let groups = supported
            .into_iter()
            .filter(|group| {
                modality.is_none_or( |modality| {
                    account_group_can_serve_modality(&group.modality_scope, modality)
                })
            })
            .map(|group| ModelGroupOption {
                group_id: group.group.id,
                group_code: group.group.code.clone(),
                group_name: group.group.name.clone(),
                is_default: group.group.is_default,
                selected: default_group_ids.contains(&group.group.id),
                // The console and the open-api both surface the 倍率 the group
                // sells at; the picker shows it next to each group name. Two
                // decimals is what the console prints and what `group_rate`
                // already uses for the same number.
                sale_multiplier: Some(group.group.sale_multiplier.to_fixed_string(2)),
            })
            .collect();
        (groups, effective)
    }

    /// True when the group has a callable account that can reach the model,
    /// no model access policy forbids it, and its declared support scope
    /// (`supported_vendors`/`supported_models`) covers the model. The scope
    /// check is what keeps the picker/console membership identical to the
    /// routing-time screening: a group that does not declare the model would
    /// be rejected by the selector, so it must not be listed as serving it
    /// (nor marked as the model's default) here either.
    pub fn group_supports_model<C>(
        &self,
        catalog: &C,
        group: &SessionAccountGroup,
        model: &AiModel,
    ) -> bool
    where
        C: UpstreamAccountRouteCatalog + ?Sized,
    {
        let modalities = model_modalities(model);
        let modality_served = modalities.iter().any(|modality| {
            group.modality_scope.serves(*modality) || group.modality_scope.is_mixed()
        });
        if !modality_served {
            return false;
        }
        if group_model_access_forbids(self.model_access.get(&group.group.id), model) {
            return false;
        }
        if let Some(scope) = self.support_scopes.get(&group.group.id) {
            if !scope.allows(&model.vendor_code, &model.model)
                && !scope.allows(&model.vendor_code, &model.catalog_key)
            {
                return false;
            }
        }
        let Some(indices) = self.callable_accounts.get(&group.group.id) else {
            return false;
        };
        let callable = indices
            .iter()
            .filter_map(|index| self.routes.get(*index))
            .collect::<Vec<_>>();
        model_reachable_via_routes(catalog, model, group.group.id, &callable)
    }

    /// Effective **explicit** user default group ids for one model, in failover
    /// order. The account-level default is deliberately not included: the
    /// console renders it as the inherited fallback, not as a user selection.
    pub fn effective_default_group_ids<C>(
        &self,
        catalog: &C,
        model: &AiModel,
        tenant_id: i64,
        organization_id: i64,
        user_id: i64,
    ) -> Vec<i64>
    where
        C: UpstreamAccountRouteCatalog + ?Sized,
    {
        self.effective_default(catalog, model, tenant_id, organization_id, user_id)
            .map(|(ids, _)| ids)
            .unwrap_or_default()
    }

    /// Explicit user default group ids plus the rule scope that produced them.
    ///
    /// A configured group only counts when it can actually serve the model
    /// (callable account + model access), so the console never shows a
    /// selection that would fall through at routing time. `None` means the
    /// caller has no explicit rule for this model; the account-level default is
    /// then reported separately by [`Self::account_default`].
    pub fn effective_default<C>(
        &self,
        catalog: &C,
        model: &AiModel,
        tenant_id: i64,
        organization_id: i64,
        user_id: i64,
    ) -> Option<(Vec<i64>, String)>
    where
        C: UpstreamAccountRouteCatalog + ?Sized,
    {
        let supported = self
            .groups
            .iter()
            .filter(|group| self.group_supports_model(catalog, group, model))
            .map(|group| group.group.id)
            .collect::<Vec<_>>();
        self.effective_default_with_supported_ids(
            model,
            tenant_id,
            organization_id,
            user_id,
            &supported,
        )
    }

    /// [`Self::effective_default`] over a caller-supplied support set, so a
    /// caller that already ran the support pass (the group listing) does not
    /// pay for it twice. Rule filtering and scope precedence are unchanged.
    fn effective_default_with_supported_ids(
        &self,
        model: &AiModel,
        tenant_id: i64,
        organization_id: i64,
        user_id: i64,
        supported_ids: &[i64],
    ) -> Option<(Vec<i64>, String)> {
        let modality = model_primary_modality(model);
        let keys = [model.model.clone(), model.catalog_key.clone()];
        let vendors = [model.vendor_code.clone()];
        let mut rules = self
            .user_routes
            .iter()
            .filter(|rule| rule.belongs_to(tenant_id, organization_id, user_id))
            .filter(|rule| crate::domain::rule_matches_request(rule, modality, &keys, &vendors))
            .filter(|rule| supported_ids.contains(&rule.account_group_id))
            .collect::<Vec<_>>();
        rules.sort_by_key(|rule| (rule.priority, rule.account_group_id));
        for scope in [
            AccountGroupRouteScope::Model,
            AccountGroupRouteScope::Vendor,
            AccountGroupRouteScope::Modality,
        ] {
            let matching = rules
                .iter()
                .filter(|rule| rule.scope == scope)
                .map(|rule| rule.account_group_id)
                .collect::<Vec<_>>();
            if !matching.is_empty() {
                return Some((matching, scope_source(scope).to_owned()));
            }
        }
        None
    }

    /// The account-level default group and reason for one model, used as the
    /// inherited fallback when the user has no explicit rule.
    pub fn account_default<C>(
        &self,
        _catalog: &C,
        model: &AiModel,
        tenant_id: i64,
        organization_id: i64,
    ) -> Option<(i64, String)>
    where
        C: UpstreamAccountRouteCatalog + ?Sized,
    {
        let modality = model_primary_modality(model);
        let keys = [model.model.clone(), model.catalog_key.clone()];
        let vendors = [model.vendor_code.clone()];
        select_session_account_group_with_user_routing(
            &self.groups,
            &[],
            tenant_id,
            organization_id,
            0,
            modality,
            &keys,
            &vendors,
            None,
        )
        .map(|selection| (selection.group().id, selection.reason().as_str().to_owned()))
    }
}

/// True when the upstream account route is reachable for the group: bound to
/// the group, with a base URL, a credential (or provider default headers), and
/// a healthy account.
pub fn account_route_is_callable_for_group(
    route: &UpstreamAccountRoute,
    account_group_id: i64,
) -> bool {
    account_route_is_callable_for_group_with_mock(route, account_group_id, false)
}

/// Mock-aware variant of [`account_route_is_callable_for_group`].
pub fn account_route_is_callable_for_group_with_mock(
    route: &UpstreamAccountRoute,
    account_group_id: i64,
    mock_enabled: bool,
) -> bool {
    route
        .account_group_bindings
        .iter()
        .any(|binding| binding.account_group_id == account_group_id)
        && route_is_callable_with_mock(route, mock_enabled)
}

/// Mock-aware callability: a mock account only has to be healthy, because the
/// vendor host and credential are never dialled. Mock dispatch is confined to
/// development/test environments, matching the selector and account-resolution
/// gates; outside them a mock-marked account is not callable even if transport
/// fields are present.
pub fn route_is_callable_with_mock(route: &UpstreamAccountRoute, mock_enabled: bool) -> bool {
    super::routing_policy::account_route_is_callable_for_routing(route, mock_enabled)
}

/// Shared callability predicate: base URL + credential (or provider default
/// headers) + healthy account.
pub fn route_is_callable(route: &UpstreamAccountRoute) -> bool {
    super::routing_policy::account_route_is_callable(route)
}

/// True when at least one of `routes` can serve `model` **for the group**
/// `account_group_id`.
///
/// Two authorities are consulted, because the runtime snapshot and the
/// in-memory test catalog carry membership differently:
///
/// * the model-route projection (`list_model_upstream_routes`), used by the
///   in-memory catalog and any catalog that materializes explicit model routes;
/// * the route's resource entitlements (`ai_resource_binding` →
///   `UpstreamResourceEntitlement`), which is how the SQL snapshot represents
///   "this account is entitled to serve this catalog model".
///
/// Entitlements are issued per (group, account) binding, so only the binding
/// to `account_group_id` counts: the same account bound to another group with
/// a matching entitlement must not make the model reachable for this group
/// (that leak listed groups as serving models routing would never dispatch
/// to them, and crossed groups in every listing built on this predicate).
pub fn model_reachable_via_routes<C>(
    catalog: &C,
    model: &AiModel,
    account_group_id: i64,
    routes: &[&UpstreamAccountRoute],
) -> bool
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    if routes.is_empty() {
        return false;
    }
    // Member-level supportedModels declarations are part of the same
    // reachability question routing answers: a group cannot be advertised as
    // serving a model when every account reachable for it is excluded by its
    // own membership declaration.
    let vendor_code = super::upstream_route_selector::resolve_model_vendor_code(
        catalog,
        &model.model,
        Some(&model.catalog_key),
    )
    .or_else(|| {
        let vendor = model.vendor_code.trim();
        (!vendor.is_empty()).then(|| vendor.to_owned())
    });
    let spellings = super::upstream_route_selector::model_access_spellings(
        catalog,
        &model.model,
        Some(&model.catalog_key),
    );
    let member_allowed_routes: Vec<&UpstreamAccountRoute> = routes
        .iter()
        .copied()
        .filter(|route| {
            super::upstream_route_selector::account_group_member_allows_model(
                catalog,
                account_group_id,
                route.account_id,
                vendor_code.as_deref(),
                &spellings,
            )
        })
        .collect();
    if member_allowed_routes.is_empty() {
        return false;
    }
    let routes = &member_allowed_routes;
    let model_keys = [model.model.as_str(), model.catalog_key.as_str()];
    let serviceable = routes.iter().any(|route| {
        route
            .account_group_bindings
            .iter()
            .filter(|binding| binding.account_group_id == account_group_id)
            .any(|binding| match binding.resource_entitlements.as_deref() {
                // An account without explicit resource bindings is unrestricted
                // at routing time (`account_route_allows_model_request` returns
                // true for `None`), so the group can serve every model its
                // access policy and support scope allow. Listing must not treat
                // that account as entitled to nothing.
                None => true,
                Some(entitlements) => entitlements.iter().any(|entitlement| {
                    entitlement
                        .route_kind
                        .as_deref()
                        .is_none_or(|kind| kind.eq_ignore_ascii_case("model"))
                        && model_keys.iter().any(|key| {
                            entitlement
                                .catalog_key
                                .as_deref()
                                .is_some_and(|value| value.eq_ignore_ascii_case(key))
                                || entitlement
                                    .model
                                    .as_deref()
                                    .is_some_and(|value| value.eq_ignore_ascii_case(key))
                                || entitlement.resource_code.eq_ignore_ascii_case(key)
                                || entitlement
                                    .api_code
                                    .as_deref()
                                    .is_some_and(|value| value.eq_ignore_ascii_case(key))
                        })
                }),
            })
    });
    if serviceable {
        return true;
    }
    model_keys.iter().any(|key| {
        catalog.list_model_upstream_routes(key).iter().any(|route| {
            routes.iter().any(|candidate| {
                candidate.account_id == route.account_id
                    && candidate.supplier_code == route.supplier_code
            })
        })
    })
}

/// Resolves a requested model id to one catalog model.
///
/// Model ids arrive in several shapes depending on the caller and transport:
///
/// * bare vendor-native id — `gpt-4o`;
/// * fully qualified catalog key — `openai/gpt-4o`;
/// * an already URL-decoded path segment (`openai/gpt-4o`) or the raw
///   percent-encoded form (`openai%2Fgpt-4o`);
/// * an OpenRouter/colon alias — `openai:gpt-4o`, `openai：gpt-4o`.
///
/// The exact catalog key wins. When only a bare name is known, it must resolve
/// to exactly one catalog model; an ambiguous bare name returns `None` rather
/// than guessing a vendor (routing rejects ambiguity elsewhere for the same
/// reason).
pub fn resolve_catalog_model<C>(catalog: &C, requested: &str) -> Option<AiModel>
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    let decoded = percent_decode_model_id(requested);
    let requested = decoded.trim().trim_matches('/').trim();
    if requested.is_empty() {
        return None;
    }
    if let Some(model) = catalog.find_model(requested) {
        return Some(model);
    }
    // The catalog name index already handles catalog keys and OpenRouter-style
    // aliases; each returned key is an exact catalog key.
    for key in catalog.model_catalog_keys_by_name(requested) {
        if let Some(model) = catalog.find_model(&key) {
            return Some(model);
        }
    }
    for key in crate::ports::resolve_model_alias_catalog_keys(catalog, requested) {
        if let Some(model) = catalog.find_model(&key) {
            return Some(model);
        }
    }

    let (vendor_hint, bare_model) = match requested.split_once('/') {
        Some((vendor, model)) => (Some(vendor.trim()), model.trim()),
        None => (None, requested),
    };
    if !bare_model.is_empty() {
        let mut matches = Vec::new();
        catalog.visit_models(None, &mut |model| {
            let vendor_matches = vendor_hint.is_none_or( |vendor| {
                model.vendor_code.eq_ignore_ascii_case(vendor)
            });
            if vendor_matches
                && (model.model.eq_ignore_ascii_case(bare_model)
                    || model.catalog_key.eq_ignore_ascii_case(requested))
            {
                matches.push(model.clone());
            }
            true
        });
        if matches.len() == 1 {
            return matches.pop();
        }
        // A vendor-qualified request is unambiguous even when several vendors
        // publish the same bare model.
        if vendor_hint.is_some() {
            return matches.into_iter().next();
        }
    }
    None
}

/// Decodes `%XX` escapes in one path segment without pulling a new dependency.
/// Invalid escapes are preserved verbatim; only valid UTF-8 is produced.
fn percent_decode_model_id(value: &str) -> String {
    if !value.contains('%') {
        return value.to_owned();
    }
    let bytes = value.as_bytes();
    let mut decoded = Vec::with_capacity(bytes.len());
    let mut index = 0;
    while index < bytes.len() {
        if bytes[index] == b'%' && index + 2 < bytes.len() {
            let high = (bytes[index + 1] as char).to_digit(16);
            let low = (bytes[index + 2] as char).to_digit(16);
            if let (Some(high), Some(low)) = (high, low) {
                decoded.push((high * 16 + low) as u8);
                index += 3;
                continue;
            }
        }
        decoded.push(bytes[index]);
        index += 1;
    }
    String::from_utf8_lossy(&decoded).into_owned()
}
pub fn model_primary_modality(model: &AiModel) -> Option<SessionAccountGroupModality> {
    model_modalities(model).into_iter().next()
}

/// Catalog modalities a model can serve, derived from its capability list.
pub fn model_modalities(model: &AiModel) -> Vec<SessionAccountGroupModality> {
    let mut modalities = Vec::new();
    for capability in &model.capabilities {
        let modality = match capability.trim().to_ascii_lowercase().as_str() {
            "chat" | "embedding" | "rerank" => SessionAccountGroupModality::Llm,
            "image" | "image_generation" => SessionAccountGroupModality::Image,
            "video" | "video_generation" => SessionAccountGroupModality::Video,
            "audio" | "audio_generation" | "speech" | "tts" | "asr" => {
                SessionAccountGroupModality::Audio
            }
            "music" | "music_generation" => SessionAccountGroupModality::Music,
            _ => continue,
        };
        if !modalities.contains(&modality) {
            modalities.push(modality);
        }
    }
    if modalities.is_empty() {
        modalities.push(SessionAccountGroupModality::Llm);
    }
    modalities
}

/// Builds the console's modality → vendor → model catalog.
///
/// `modality` and `vendor_code` are optional filters; the page fetches one
/// modality at a time so the response stays small.
pub fn build_model_group_catalog<C>(
    catalog: &C,
    subject: (i64, i64, i64),
    modality: Option<SessionAccountGroupModality>,
    vendor_code: Option<&str>,
    index: &ModelGroupRoutingIndex,
) -> Vec<ModelGroupCatalogModality>
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    let (tenant_id, organization_id, user_id) = subject;
    let vendor_code = vendor_code
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(|value| value.to_ascii_lowercase());
    let mut catalog_rows: Vec<(String, String, String, ModelGroupCatalogModel)> = Vec::new();
    catalog.visit_models(None, &mut |model| {
        let model_modalities = model_modalities(model);
        let matching_modalities = match modality {
            Some(requested) => {
                if model_modalities.contains(&requested) {
                    vec![requested]
                } else {
                    Vec::new()
                }
            }
            None => model_modalities.clone(),
        };
        if matching_modalities.is_empty() {
            return true;
        }
        if vendor_code
            .as_deref()
            .is_some_and(|filter| !model.vendor_code.eq_ignore_ascii_case(filter))
        {
            return true;
        }
        let (groups, effective) = index.groups_for_model_with_effective_default(
            catalog,
            model,
            tenant_id,
            organization_id,
            Some(user_id),
            modality,
        );
        if groups.is_empty() {
            return true;
        }
        let default_group_codes = effective
            .as_ref()
            .map(|(ids, _)| {
                ids.iter()
                    .filter_map(|id| {
                        index
                            .groups
                            .iter()
                            .find(|group| group.group.id == *id)
                            .map(|group| group.group.code.clone())
                    })
                    .collect::<Vec<_>>()
            })
            .unwrap_or_default();
        // When no explicit rule exists, surface the inherited account-level
        // default as the source (the group codes stay empty so the console
        // renders "use account default" as the active choice).
        let default_source = effective
            .as_ref()
            .map(|(_, source)| source.clone())
            .or_else(|| {
                index
                    .account_default(catalog, model, tenant_id, organization_id)
                    .map(|(_, source)| source)
            });
        for model_modality in matching_modalities {
            let vendor_name = catalog
                .find_vendor(&model.vendor_code)
                .map(|vendor| vendor.display_name.clone())
                .unwrap_or_else(|| model.vendor_code.clone());
            catalog_rows.push((
                model_modality.wire_modality().to_owned(),
                model.vendor_code.clone(),
                vendor_name,
                ModelGroupCatalogModel {
                    model: model.model.clone(),
                    catalog_key: model.catalog_key.clone(),
                    display_name: model.display_name.clone(),
                    vendor_code: model.vendor_code.clone(),
                    modalities: model_modalities
                        .iter()
                        .map(|value| value.wire_modality().to_owned())
                        .collect(),
                    groups: groups.clone(),
                    default_group_codes: default_group_codes.clone(),
                    default_source: default_source.clone(),
                },
            ));
        }
        true
    });

    let mut by_modality: Vec<ModelGroupCatalogModality> = Vec::new();
    for (modality_code, vendor_code, vendor_name, model) in catalog_rows {
        let modality_entry = match by_modality
            .iter_mut()
            .find(|entry| entry.modality == modality_code)
        {
            Some(entry) => entry,
            None => {
                by_modality.push(ModelGroupCatalogModality {
                    modality: modality_code.clone(),
                    vendors: Vec::new(),
                });
                by_modality.last_mut().expect("just pushed")
            }
        };
        let vendor_entry = match modality_entry
            .vendors
            .iter_mut()
            .find(|entry| entry.vendor_code == vendor_code)
        {
            Some(entry) => entry,
            None => {
                modality_entry.vendors.push(ModelGroupCatalogVendor {
                    vendor_code: vendor_code.clone(),
                    vendor_name,
                    models: Vec::new(),
                });
                modality_entry.vendors.last_mut().expect("just pushed")
            }
        };
        vendor_entry.models.push(model);
    }
    for entry in &mut by_modality {
        entry
            .vendors
            .sort_by(|left, right| left.vendor_name.cmp(&right.vendor_name));
        for vendor in &mut entry.vendors {
            vendor
                .models
                .sort_by(|left, right| left.display_name.cmp(&right.display_name));
        }
    }
    by_modality.sort_by(|left, right| {
        modality_order(&left.modality).cmp(&modality_order(&right.modality))
    });
    by_modality
}

fn scope_source(scope: AccountGroupRouteScope) -> &'static str {
    match scope {
        AccountGroupRouteScope::Model => "user-model-default",
        AccountGroupRouteScope::Vendor => "user-vendor-default",
        AccountGroupRouteScope::Modality => "user-modality-default",
    }
}

fn modality_order(value: &str) -> u8 {
    match value {
        "text" => 0,
        "image" => 1,
        "video" => 2,
        "audio" => 3,
        "music" => 4,
        _ => 9,
    }
}

/// Groups that can serve `model`, without a subject scope (used by the
/// open-api where the key/user scope is resolved separately).
pub fn model_group_options<C>(
    catalog: &C,
    model: &AiModel,
    tenant_id: i64,
    organization_id: i64,
) -> Vec<ModelGroupOption>
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    model_group_options_for_context(catalog, model, tenant_id, organization_id, None, None)
}

/// Open-api projection of the groups that serve `model`, with
/// `defaultForModel` set for the group a request without an override would use.
///
/// * API-key traffic passes `user_id = None` and the key's own `group_id` as
///   `fallback_group_id`; the bound default group is marked when it serves the
///   model.
/// * Auth-token traffic passes `user_id = Some(..)`; explicit user rules mark
///   their selected groups, and when the user has no rule the account-level
///   default is marked instead.
pub fn model_group_options_for_context<C>(
    catalog: &C,
    model: &AiModel,
    tenant_id: i64,
    organization_id: i64,
    user_id: Option<i64>,
    fallback_group_id: Option<i64>,
) -> Vec<ModelGroupOption>
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    model_group_options_for_context_with_tenant_unified(
        catalog,
        model,
        tenant_id,
        organization_id,
        user_id,
        fallback_group_id,
        false,
    )
}

/// Open-api projection variant admitting the verified tenant's unified
/// (`organization_id == 0`) routing group for a seat-based auth-token
/// `ORGANIZATION` login. The tenant-unified pool is the only routing tier for
/// that profile.
pub fn model_group_options_for_context_with_tenant_unified<C>(
    catalog: &C,
    model: &AiModel,
    tenant_id: i64,
    organization_id: i64,
    user_id: Option<i64>,
    fallback_group_id: Option<i64>,
    allow_tenant_unified: bool,
) -> Vec<ModelGroupOption>
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    let index = ModelGroupRoutingIndex::build(catalog);
    let tenant_unified_only = allow_tenant_unified && organization_id > 0;
    let effective_organization_id = if tenant_unified_only { 0 } else { organization_id };
    let mut groups = index
        .groups_for_model_with_effective_default_and_scope(
            catalog,
            model,
            tenant_id,
            organization_id,
            user_id,
            None,
            allow_tenant_unified,
        )
        .0;
    if groups.iter().any(|group| group.selected) {
        return groups;
    }
    let default_group_id = fallback_group_id.or_else(|| {
        index
            .account_default(catalog, model, tenant_id, effective_organization_id)
            .map(|(id, _)| id)
            .or_else(|| {
                if !tenant_unified_only {
                    return None;
                }
                let modality = model_primary_modality(model);
                let keys = [model.model.clone(), model.catalog_key.clone()];
                let vendors = [model.vendor_code.clone()];
                crate::domain::select_session_account_group_for_tenant_unified_organization_login(
                    &index.groups,
                    &index.user_routes,
                    tenant_id,
                    organization_id,
                    0,
                    modality,
                    &keys,
                    &vendors,
                    None,
                    None,
                )
                .map(|selection| selection.group().id)
            })
    });
    if let Some(default_group_id) = default_group_id {
        for group in &mut groups {
            group.selected = group.group_id == default_group_id;
        }
    }
    groups
}

/// Resolves the catalog model a request actually routes to, applying model
/// mappings first (global, then vendor-scoped — the same precedence the
/// open-api runtime uses in `openai_runtime.rs`).
///
/// Session group selection and model lookup previously resolved the wire
/// name directly against the catalog, so an alias that exists only as a
/// mapping (or an ambiguous bare name a mapping disambiguates) selected the
/// group for the *unmapped* identity — and since a session has exactly one
/// selected group, the mapped model could then be forbidden with no other
/// candidate group to fall through to. Returns `None` when neither mapping
/// nor name resolution identifies a catalog model; callers keep their
/// existing fallback behaviour in that case.
pub fn resolve_effective_catalog_model<C>(catalog: &C, requested: &str) -> Option<AiModel>
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    let normalized = crate::domain::normalize_wire_model_id(requested);
    if normalized.trim().is_empty() {
        return None;
    }
    let global = catalog.resolve_model_mapping(
        &normalized,
        &crate::domain::ResolveModelMappingContext::new(),
    );
    let global_effective = global
        .as_ref()
        .map(|mapping| mapping.effective_catalog_key())
        .unwrap_or(normalized.as_str());
    let global_model = resolve_catalog_model(catalog, global_effective)?;
    let vendor_mapping = catalog.resolve_model_mapping(
        &normalized,
        &crate::domain::ResolveModelMappingContext::new()
            .with_vendor_code(global_model.vendor_code.as_str()),
    );
    let effective = vendor_mapping
        .as_ref()
        .or(global.as_ref())
        .map(|mapping| mapping.effective_catalog_key())
        .unwrap_or(global_effective);
    if effective == global_model.catalog_key || effective == global_model.model {
        return Some(global_model);
    }
    resolve_catalog_model(catalog, effective).or(Some(global_model))
}

/// Ids of the groups that can serve `model` inside `(tenant, organization)`.
///
/// This is the per-request variant of [`ModelGroupRoutingIndex::groups_for_model`]:
/// it only inspects the one model instead of pre-computing every group's
/// membership, so the auth-token resolver can restrict a one-to-many rule list
/// to usable groups without building the whole console catalog.
pub fn model_supported_group_ids<C>(
    catalog: &C,
    model: &AiModel,
    tenant_id: i64,
    organization_id: i64,
) -> Vec<i64>
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    let routes = catalog.list_upstream_account_routes();
    let modalities = model_modalities(model);
    // 可调用路由按分组各算一次即可：此前在每个分组的过滤里对全量路由
    // 重新过滤并收集，整体复杂度是 O(分组数 × 路由数 × 可调用判定)，且
    // `account_route_is_callable_for_group_with_mock` 还要逐路由查分组绑定。
    // 分组先行收集后按组分桶，判定只跑一遍。
    let mut callable_by_group: std::collections::HashMap<i64, Vec<&crate::domain::UpstreamAccountRoute>> =
        std::collections::HashMap::new();
    for route in &routes {
        // 可调用性与分组无关（绑定关系在分桶时满足），每条路由只判一次。
        if !route_is_callable_with_mock(
            route,
            catalog.account_mock_enabled(route.account_id),
        ) {
            continue;
        }
        for group_id in route
            .account_group_bindings
            .iter()
            .map(|binding| binding.account_group_id)
        {
            callable_by_group.entry(group_id).or_default().push(route);
        }
    }
    catalog
        .list_session_account_groups()
        .into_iter()
        .filter(|group| {
            crate::domain::upstream_account_group_in_subject_scope(
                &group.group,
                tenant_id,
                organization_id,
            )
        })
        .filter(|group| {
            modalities.iter().any(|modality| {
                group.modality_scope.serves(*modality) || group.modality_scope.is_mixed()
            })
        })
        .filter(|group| {
            !group_model_access_forbids(
                catalog.account_group_model_access(group.group.id).as_ref(),
                model,
            )
        })
        .filter(|group| {
            let empty: Vec<&crate::domain::UpstreamAccountRoute> = Vec::new();
            let callable = callable_by_group.get(&group.group.id).unwrap_or(&empty);
            model_reachable_via_routes(catalog, model, group.group.id, callable)
        })
        .map(|group| group.group.id)
        .collect()
}

/// True when the group's model access policy forbids `model`.
/// Narrows a reachable-group set to the groups that actually **declare support**
/// for `model`.
///
/// This is the routing hot path's first stage. `candidates` is what account
/// reachability already proved; the support index answers the cheaper, earlier
/// question of which pools stock the model at all, so the selector stops
/// considering pools that would only fail later against account routes.
///
/// Two deliberate properties:
///
/// * when **no** group declares support for the model, the input is returned
///   unchanged. An unconfigured deployment (or a model nobody has claimed yet)
///   must keep routing exactly as it did before support scopes existed — the
///   declaration narrows, it never becomes a requirement;
/// * the result is intersected, never widened: a group that declares support but
///   cannot actually reach the model is still excluded.
pub fn narrow_candidates_to_declared_support<C>(
    catalog: &C,
    model: &AiModel,
    candidates: Vec<i64>,
) -> Vec<i64>
where
    C: UpstreamAccountRouteCatalog + ?Sized,
{
    let keys = [model.model.trim(), model.catalog_key.trim()]
        .into_iter()
        .filter(|key| !key.is_empty())
        .collect::<Vec<_>>();
    let declared = catalog.supported_group_ids_for_model(&keys);
    // A support scope is a *per-group supply declaration*: a candidate group
    // without a scope (or with an unconstrained scope) serves every model and
    // must not be dropped merely because another candidate group declared a
    // narrower list. Only candidate groups that actually declare a scope are
    // narrowed by that declaration.
    let any_candidate_declares_support = candidates.iter().any(|group_id| {
        catalog
            .account_group_support_scope(*group_id)
            .is_some_and(|scope| !scope.is_unconstrained())
    });
    if !any_candidate_declares_support {
        return candidates;
    }
    candidates
        .into_iter()
        .filter(|group_id| match catalog.account_group_support_scope(*group_id) {
            None => true,
            Some(scope) if scope.is_unconstrained() => true,
            Some(_) => declared.contains(group_id),
        })
        .collect()
}
pub fn group_model_access_forbids(
    access: Option<&AccountGroupModelAccess>,
    model: &AiModel,
) -> bool {
    let Some(access) = access else {
        return false;
    };
    // Use the same spelling set as the runtime filter: a rule saved with the
    // qualified catalog key (`openai/gpt-4o`) must allow the model in the
    // listing/membership predicates too, or a listed group would be routed
    // away as forbidden.
    let spellings = [model.model.clone(), model.catalog_key.clone()];
    crate::application::upstream_route_selector::model_access_forbidden_reason_for_spellings(
        Some(&model.vendor_code),
        &spellings,
        access,
    )
    .is_some()
}

/// Convenience: whether a scope serves a modality (used by the console to grey
/// out groups that cannot serve the selected modality).
pub fn scope_serves_modality(
    scope: &AccountGroupModalityScope,
    modality: SessionAccountGroupModality,
) -> bool {
    account_group_can_serve_modality(scope, modality)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::{
        AccountGroupModalityScope, AccountGroupSupportScope, DecimalValue, ModelVendor,
        ModelVendorDefinition, SupportedModelEntry, UpstreamAccountGroup,
        UpstreamAccountGroupBinding, UpstreamAccountRoutingStrategy, UpstreamResourceEntitlement,
    };
    use crate::infrastructure::InMemoryPricingCatalog;

    const TENANT_ID: i64 = 100_001;

    fn group(id: i64, code: &str, is_default: bool) -> UpstreamAccountGroup {
        UpstreamAccountGroup {
            id,
            tenant_id: TENANT_ID,
            organization_id: 0,
            name: code.to_owned(),
            code: code.to_owned(),
            is_default,
            pricing_plan_tenant_id: TENANT_ID,
            pricing_plan_organization_id: 0,
            pricing_plan_id: 1,
            pricing_plan_code: "standard".to_owned(),
            routing_strategy: UpstreamAccountRoutingStrategy::LeastCost,
            fallback_mode: crate::domain::UpstreamAccountFallbackMode::Sequential,
            priority: 100,
            sale_multiplier: DecimalValue::ONE,
        }
    }

    /// A route that carries only `ai_resource_binding` entitlements (the SQL
    /// snapshot shape: no explicit model-route projection).
    fn entitlement_route(
        account_id: i64,
        group_id: i64,
        catalog_key: &str,
    ) -> UpstreamAccountRoute {
        let entitlement =
            UpstreamResourceEntitlement::new(catalog_key, "model").with_route_kind("model");
        let mut route = UpstreamAccountRoute::new("openai", account_id)
            .with_upstream_endpoint(Some("https://api.openai.com"), Some("vault://openai"));
        route.account_group_bindings = vec![UpstreamAccountGroupBinding::new(group_id, 10, 100)
            .with_resource_entitlements(vec![entitlement])];
        route
    }

    /// A callable account bound to the group with no `ai_resource_binding`
    /// rows: routing treats the binding as unrestricted (`resource_entitlements
    /// == None`), so it can serve any model the group declares.
    fn unrestricted_route(account_id: i64, group_id: i64) -> UpstreamAccountRoute {
        let mut route = UpstreamAccountRoute::new("openai", account_id)
            .with_upstream_endpoint(Some("https://api.openai.com"), Some("vault://openai"));
        route.account_group_bindings = vec![UpstreamAccountGroupBinding::new(group_id, 10, 100)];
        route
    }

    fn catalog() -> (InMemoryPricingCatalog, AiModel) {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.add_vendor(ModelVendorDefinition::new(
            "openai",
            ModelVendor::OpenAi,
            "OpenAI",
        ));
        let model = AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]);
        catalog.add_model(model.clone());
        catalog.add_upstream_account_group(group(10, "default-group", true));
        catalog.add_upstream_account_group(group(20, "backup-group", false));
        catalog.set_upstream_account_group_modality_scope(10, AccountGroupModalityScope::mixed());
        catalog.set_upstream_account_group_modality_scope(20, AccountGroupModalityScope::mixed());
        // Account 1001 only reaches the model through resource entitlements.
        catalog.add_upstream_account_route(entitlement_route(1001, 10, "openai/gpt-4o"));
        catalog.add_upstream_account_route(entitlement_route(1002, 20, "openai/gpt-4o"));
        (catalog, model)
    }

    #[test]
    fn resolves_bare_prefixed_encoded_and_alias_model_ids() {
        let (catalog, model) = catalog();
        assert_eq!(
            Some(model.catalog_key.clone()),
            resolve_catalog_model(&catalog, "gpt-4o").map(|found| found.catalog_key)
        );
        assert_eq!(
            Some(model.catalog_key.clone()),
            resolve_catalog_model(&catalog, "openai/gpt-4o").map(|found| found.catalog_key)
        );
        assert_eq!(
            Some(model.catalog_key.clone()),
            resolve_catalog_model(&catalog, "openai%2Fgpt-4o").map(|found| found.catalog_key)
        );
        assert_eq!(
            Some(model.catalog_key.clone()),
            resolve_catalog_model(&catalog, "openai:gpt-4o").map(|found| found.catalog_key)
        );
        assert_eq!(
            Some(model.catalog_key.clone()),
            resolve_catalog_model(&catalog, "openai：gpt-4o").map(|found| found.catalog_key)
        );
        assert!(resolve_catalog_model(&catalog, "openai/does-not-exist").is_none());
        assert!(resolve_catalog_model(&catalog, "").is_none());
    }

    #[test]
    fn entitlement_only_routes_count_as_model_membership() {
        let (catalog, model) = catalog();
        let index = ModelGroupRoutingIndex::build(&catalog);
        let groups = index.groups_for_model(&catalog, &model, TENANT_ID, 0, None, None);
        assert_eq!(
            vec![10, 20],
            groups
                .iter()
                .map(|group| group.group_id)
                .collect::<Vec<_>>()
        );
    }

    #[test]
    fn unrestricted_accounts_count_as_model_membership_like_routing_does() {
        // Reported defect: a group configured with 支持模型 (supported_models)
        // and a callable account, but no `ai_resource_binding` rows, was absent
        // from the model group catalog / pricing group cards even though the
        // dispatcher treats the account as unrestricted and routes to it.
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.add_vendor(ModelVendorDefinition::new(
            "openai",
            ModelVendor::OpenAi,
            "OpenAI",
        ));
        let model = AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]);
        let other = AiModel::new("gpt-4o-mini", "GPT-4o mini", "openai", vec!["chat"]);
        catalog.add_model(model.clone());
        catalog.add_model(other.clone());
        catalog.add_upstream_account_group(group(10, "deepseek-peak", false));
        catalog.set_upstream_account_group_modality_scope(10, AccountGroupModalityScope::mixed());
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
        catalog.add_upstream_account_route(unrestricted_route(1004, 10));

        let index = ModelGroupRoutingIndex::build(&catalog);
        let groups = index.groups_for_model(&catalog, &model, TENANT_ID, 0, None, None);
        assert_eq!(
            vec![10],
            groups
                .iter()
                .map(|group| group.group_id)
                .collect::<Vec<_>>(),
            "a callable unrestricted account bound to the group serves the declared model"
        );
        assert!(
            index
                .groups_for_model(&catalog, &other, TENANT_ID, 0, None, None)
                .is_empty(),
            "the support declaration still narrows the unrestricted account to its listed models"
        );
    }

    #[test]
    fn unrestricted_binding_is_scoped_to_its_own_group() {
        // The shared account is unrestricted in group 20 but explicitly
        // entitled to only another model in group 10. Group 10 must not borrow
        // group 20's unrestricted binding.
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.add_vendor(ModelVendorDefinition::new(
            "openai",
            ModelVendor::OpenAi,
            "OpenAI",
        ));
        let model = AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]);
        catalog.add_model(model.clone());
        catalog.add_upstream_account_group(group(10, "restricted-group", false));
        catalog.add_upstream_account_group(group(20, "unrestricted-group", false));
        catalog.set_upstream_account_group_modality_scope(10, AccountGroupModalityScope::mixed());
        catalog.set_upstream_account_group_modality_scope(20, AccountGroupModalityScope::mixed());
        let mut shared_route = UpstreamAccountRoute::new("openai", 1005)
            .with_upstream_endpoint(Some("https://api.openai.com"), Some("vault://openai"));
        shared_route.account_group_bindings = vec![
            UpstreamAccountGroupBinding::new(10, 10, 100).with_resource_entitlements(vec![
                UpstreamResourceEntitlement::new("openai/gpt-4o-mini", "model")
                    .with_route_kind("model"),
            ]),
            UpstreamAccountGroupBinding::new(20, 10, 100),
        ];
        catalog.add_upstream_account_route(shared_route);
        let index = ModelGroupRoutingIndex::build(&catalog);
        let groups = index.groups_for_model(&catalog, &model, TENANT_ID, 0, None, None);
        assert_eq!(
            vec![20],
            groups
                .iter()
                .map(|group| group.group_id)
                .collect::<Vec<_>>(),
            "only the unrestricted binding's own group is listed"
        );
    }

    #[test]
    fn entitlements_do_not_leak_across_groups_sharing_one_account() {
        // 回归：同一账号同时绑定两个分组时，权益按 (分组, 账号) 绑定下发。
        // 模型可达性必须只看当前分组的那份绑定；此前遍历路由的全部绑定，
        // 分组 20 会借分组 10 绑定上的 gpt-4o 权益被列为支持 gpt-4o（串组），
        // 而选路按分组绑定筛选时根本派发不到该账号。
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.add_vendor(ModelVendorDefinition::new(
            "openai",
            ModelVendor::OpenAi,
            "OpenAI",
        ));
        let model = AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]);
        catalog.add_model(model.clone());
        catalog.add_upstream_account_group(group(10, "default-group", true));
        catalog.add_upstream_account_group(group(20, "backup-group", false));
        catalog.set_upstream_account_group_modality_scope(10, AccountGroupModalityScope::mixed());
        catalog.set_upstream_account_group_modality_scope(20, AccountGroupModalityScope::mixed());
        // One shared account: group 10's binding entitles gpt-4o, group 20's
        // binding entitles only a model outside this catalog.
        let mut shared_route = entitlement_route(1003, 10, "openai/gpt-4o");
        shared_route.account_group_bindings.push(
            UpstreamAccountGroupBinding::new(20, 10, 100).with_resource_entitlements(vec![
                UpstreamResourceEntitlement::new("anthropic/claude-sonnet-4", "model")
                    .with_route_kind("model"),
            ]),
        );
        catalog.add_upstream_account_route(shared_route);
        let index = ModelGroupRoutingIndex::build(&catalog);
        let groups = index.groups_for_model(&catalog, &model, TENANT_ID, 0, None, None);
        assert_eq!(
            vec![10],
            groups
                .iter()
                .map(|group| group.group_id)
                .collect::<Vec<_>>(),
            "group 20's own binding entitles only a non-catalog model; it must not borrow group 10's entitlement"
        );
    }

    #[test]
    fn declared_support_scope_excludes_groups_from_model_membership() {
        // 回归：展示面曾只看可达性与黑白名单、列出声明不支持该模型的组，
        // 用户在选择器里选中后实际路由被选路筛选拒绝。
        let (mut catalog, model) = catalog();
        catalog.set_account_group_support_scope(
            20,
            AccountGroupSupportScope::new(
                &[],
                vec![SupportedModelEntry::new("anthropic", Vec::new())],
            ),
        );
        catalog.set_account_group_support_scope(
            10,
            AccountGroupSupportScope::new(&["openai"], Vec::new()),
        );
        let index = ModelGroupRoutingIndex::build(&catalog);
        let groups = index.groups_for_model(&catalog, &model, TENANT_ID, 0, None, None);
        assert_eq!(
            vec![10],
            groups
                .iter()
                .map(|group| group.group_id)
                .collect::<Vec<_>>(),
            "group 20 declares a different vendor; group 10 declares the whole vendor"
        );
    }

    #[test]
    fn explicit_rule_is_selected_and_empty_rule_reports_the_inherited_source() {
        let (mut catalog, _model) = catalog();
        catalog.add_user_account_group_route(UserAccountGroupRoute {
            tenant_id: TENANT_ID,
            organization_id: 0,
            user_id: 30,
            scope: AccountGroupRouteScope::Model,
            modality: "text".to_owned(),
            vendor_code: "openai".to_owned(),
            model: "gpt-4o".to_owned(),
            account_group_id: 20,
            account_group_code: "backup-group".to_owned(),
            priority: 10,
        });

        let catalog_entries = build_model_group_catalog(
            &catalog,
            (TENANT_ID, 0, 30),
            Some(SessionAccountGroupModality::Llm),
            Some("openai"),
            &ModelGroupRoutingIndex::build(&catalog),
        );
        let model_entry = &catalog_entries[0].vendors[0].models[0];
        assert_eq!(vec!["backup-group"], model_entry.default_group_codes);
        assert_eq!(
            Some("user-model-default"),
            model_entry.default_source.as_deref()
        );

        // No rule: the account default is the inherited source, not a user
        // selection, so `defaultGroupCodes` stays empty.
        let empty = build_model_group_catalog(
            &catalog,
            (TENANT_ID, 0, 31),
            Some(SessionAccountGroupModality::Llm),
            Some("openai"),
            &ModelGroupRoutingIndex::build(&catalog),
        );
        let inherited = &empty[0].vendors[0].models[0];
        assert!(inherited.default_group_codes.is_empty());
        assert!(inherited.default_source.is_some());
    }

    #[test]
    fn api_key_default_group_is_marked_when_it_serves_the_model() {
        let (catalog, model) = catalog();
        let groups =
            model_group_options_for_context(&catalog, &model, TENANT_ID, 0, None, Some(20));
        assert_eq!(1, groups.iter().filter(|group| group.selected).count());
        assert!(groups
            .iter()
            .any(|group| group.group_id == 20 && group.selected));
    }

    #[test]
    fn member_supported_models_narrows_group_membership() {
        let mut catalog = InMemoryPricingCatalog::default();
        let supported = AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]);
        let unsupported = AiModel::new("gpt-4o-mini", "GPT-4o mini", "openai", vec!["chat"]);
        catalog.add_model(supported.clone());
        catalog.add_model(unsupported.clone());
        catalog.add_upstream_account_group(group(10, "restricted-group", false));
        catalog.set_upstream_account_group_modality_scope(10, AccountGroupModalityScope::mixed());
        catalog.add_upstream_account_route(unrestricted_route(1004, 10));
        catalog.set_account_group_member_support_scope(
            10,
            1004,
            AccountGroupSupportScope::new(
                &[],
                vec![SupportedModelEntry::new(
                    "openai",
                    vec!["gpt-4o".to_owned()],
                )],
            ),
        );
        let index = ModelGroupRoutingIndex::build(&catalog);
        assert_eq!(
            vec![10],
            index
                .groups_for_model(&catalog, &supported, TENANT_ID, 0, None, None)
                .iter()
                .map(|group| group.group_id)
                .collect::<Vec<_>>()
        );
        assert!(index
            .groups_for_model(&catalog, &unsupported, TENANT_ID, 0, None, None)
            .is_empty());
    }

    #[test]
    fn declared_support_narrows_the_candidate_pool() {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.set_account_group_support_scope(
            10,
            AccountGroupSupportScope::new(&["openai"], Vec::new()),
        );
        catalog.set_account_group_support_scope(
            20,
            AccountGroupSupportScope::new(
                &[],
                vec![SupportedModelEntry::new(
                    "openai",
                    vec!["gpt-4.1".to_owned()],
                )],
            ),
        );
        let model = AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]);
        assert_eq!(
            vec![10],
            narrow_candidates_to_declared_support(&catalog, &model, vec![10, 20]),
            "group 10 declares the whole vendor, group 20 declares a different model"
        );
    }

    #[test]
    fn an_unconfigured_catalog_keeps_every_candidate() {
        // No group declares anything, so the declaration must not act as a
        // requirement: routing keeps every group account reachability found.
        let catalog = InMemoryPricingCatalog::default();
        let model = AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]);
        assert_eq!(
            vec![10, 20, 30],
            narrow_candidates_to_declared_support(&catalog, &model, vec![10, 20, 30])
        );
    }

    #[test]
    fn declared_support_never_widens_the_reachable_set() {
        // Group 99 is not reachable and only declares openai; group 10 is the
        // reachable candidate, and its own declaration excludes the model.
        // The declaration must not add 99, and only candidate declarations
        // decide the narrowing.
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.set_account_group_support_scope(
            99,
            AccountGroupSupportScope::new(&["openai"], Vec::new()),
        );
        catalog.set_account_group_support_scope(
            10,
            AccountGroupSupportScope::new(&["anthropic"], Vec::new()),
        );
        let model = AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]);
        assert!(
            narrow_candidates_to_declared_support(&catalog, &model, vec![10]).is_empty(),
            "a declaring group that is not reachable must not be added to the pool"
        );
    }

    #[test]
    fn narrow_model_declaration_excludes_the_rest_of_the_vendor() {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.set_account_group_support_scope(
            10,
            AccountGroupSupportScope::new(
                &["openai"],
                vec![SupportedModelEntry::new(
                    "openai",
                    vec!["gpt-4o".to_owned()],
                )],
            ),
        );
        let matched = AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]);
        let other = AiModel::new("gpt-4o-mini", "GPT-4o mini", "openai", vec!["chat"]);
        assert_eq!(
            vec![10],
            narrow_candidates_to_declared_support(&catalog, &matched, vec![10])
        );
        assert!(
            narrow_candidates_to_declared_support(&catalog, &other, vec![10]).is_empty(),
            "a model entry that lists one model must not leak the vendor's other models"
        );
    }

    #[test]
    fn an_unrelated_declaring_group_does_not_narrow_unconstrained_candidates() {
        // The support index is tenant-wide. A group outside this request's
        // candidate set that declares the model must not turn an unconstrained
        // candidate into "nobody supports this model".
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.set_account_group_support_scope(
            99,
            AccountGroupSupportScope::new(
                &[],
                vec![SupportedModelEntry::new(
                    "openai",
                    vec!["gpt-4o".to_owned()],
                )],
            ),
        );
        let model = AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]);
        assert_eq!(
            vec![10],
            narrow_candidates_to_declared_support(&catalog, &model, vec![10]),
            "group 10 is unconstrained; group 99 is not a candidate"
        );
    }

    #[test]
    fn declared_support_and_model_lookup_ignore_case() {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.set_account_group_support_scope(
            10,
            AccountGroupSupportScope::new(
                &["OpenAI"],
                vec![SupportedModelEntry::new(
                    "OpenAI",
                    vec!["GPT-4O".to_owned()],
                )],
            ),
        );
        let model = AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]);
        assert_eq!(
            vec![10],
            narrow_candidates_to_declared_support(&catalog, &model, vec![10]),
            "mixed-case declarations must match the lowercase catalog model"
        );
        let uppercase_model = AiModel::new("GPT-4O", "GPT-4o", "OpenAI", vec!["chat"]);
        assert_eq!(
            vec![10],
            narrow_candidates_to_declared_support(&catalog, &uppercase_model, vec![10]),
            "uppercase request keys must match the declaration"
        );
    }

    #[test]
    fn unconstrained_candidate_survives_another_candidates_support_declaration() {
        let mut catalog = InMemoryPricingCatalog::default();
        catalog.set_account_group_support_scope(
            10,
            AccountGroupSupportScope::new(
                &[],
                vec![SupportedModelEntry::new(
                    "openai",
                    vec!["gpt-4.1".to_owned()],
                )],
            ),
        );
        catalog.set_account_group_support_scope(20, AccountGroupSupportScope::unconstrained());
        let model = AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]);
        assert_eq!(
            vec![20],
            narrow_candidates_to_declared_support(&catalog, &model, vec![10, 20]),
            "group 10 declares a different model while group 20 is unconstrained and must stay routable"
        );
    }

    #[test]
    fn qualified_whitelist_entry_does_not_forbid_the_catalog_model() {
        let model = AiModel::new("gpt-4o", "GPT-4o", "openai", vec!["chat"]);
        let access = crate::ports::AccountGroupModelAccess {
            group_id: 10,
            blacklist: Vec::new(),
            whitelist: vec![crate::ports::VendorModelListEntry {
                vendor_code: "openai".to_owned(),
                models: vec!["openai/gpt-4o".to_owned()],
            }],
        };
        assert!(
            !group_model_access_forbids(Some(&access), &model),
            "a whitelist rule saved with the qualified catalog key must match the bare model"
        );
    }
}
