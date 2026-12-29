use crate::domain::{
    AiModel, BillingMeter, GatewayAccessPolicy, GatewayApiKey, GatewayRiskRule,
    ModelMappingBindingType, ModelMappingRule, ModelPrice, ModelUpstreamRoute,
    ModelVendorDefinition, PriceSide, PricingPlan, QuotaPolicy, ResolveModelMappingContext,
    UpstreamAccountGroup, UpstreamAccountGroupMetricSnapshot, UpstreamAccountRoute,
};
use std::collections::{BTreeSet, HashMap};
use std::sync::Arc;

use crate::ports::{
    AccountBaseUrlConfig, AccountGroupModelAccess, AccountModelAccess, AdminLlmProtocolConfig,
    LlmProtocolCode, PricingCatalog, PricingDefaultRegionProvider, SupplierModelAccess,
    UpstreamAccountRouteCatalog, UpstreamRouteGateDiagnosis,
};

#[derive(Debug, Default, Clone)]
pub struct InMemoryPricingCatalog {
    vendors: Vec<ModelVendorDefinition>,
    models: Vec<AiModel>,
    model_upstream_routes: Vec<ModelUpstreamRoute>,
    upstream_account_routes: Vec<UpstreamAccountRoute>,
    model_mappings: Vec<ModelMappingRule>,
    plans: Vec<PricingPlan>,
    upstream_account_groups: Vec<UpstreamAccountGroup>,
    /// User-scoped model → account-group routing rules.
    user_account_group_routes: Vec<crate::domain::UserAccountGroupRoute>,
    /// Modality scope (`group_type` / `modalities`) per account group id, used
    /// by session (auth-token) default-group selection.
    group_modality_scopes: HashMap<i64, crate::domain::AccountGroupModalityScope>,
    api_keys: Vec<GatewayApiKey>,
    access_policies: Vec<GatewayAccessPolicy>,
    quota_policies: Vec<QuotaPolicy>,
    gateway_risk_rules: Vec<GatewayRiskRule>,
    /// Per-resource prices defined on account groups. Kept as a flat list:
    /// the layer is small and the resolver asks for one group at a time.
    group_resource_prices: Vec<crate::domain::GroupResourcePrice>,
    upstream_account_group_metric_snapshots: Vec<UpstreamAccountGroupMetricSnapshot>,
    prices: Vec<ModelPrice>,
    account_group_model_access: HashMap<i64, AccountGroupModelAccess>,
    /// Support scopes declared per account group, mirroring the snapshot's
    /// `supported_vendors` / `supported_models` columns.
    support_scope_by_group: HashMap<i64, crate::domain::AccountGroupSupportScope>,
    /// Per-membership supported-model declarations, mirroring
    /// `ai_upstream_account_group_member.supported_models`. Only configured
    /// (non-unconstrained) memberships are stored.
    support_scope_by_group_member: HashMap<(i64, i64), crate::domain::AccountGroupSupportScope>,
    /// Scope-keyed supplier model access; `(0, 0, code)` acts as the legacy
    /// unscoped fixture entry so existing single-scope tests keep working.
    supplier_model_access: HashMap<(i64, i64, String), SupplierModelAccess>,
    account_model_access: HashMap<i64, AccountModelAccess>,
    supplier_default_base_urls: HashMap<(i64, i64, String), String>,
    supplier_type_by_code: HashMap<(i64, i64, String), String>,
    /// Supplier per-protocol Base URLs, mirroring `ai_upstream_supplier.protocols`.
    /// Tests drive the same per-protocol precedence the SQL snapshot serves.
    supplier_protocol_base_urls: HashMap<String, Vec<AdminLlmProtocolConfig>>,
    account_default_base_urls: HashMap<i64, String>,
    default_regions_by_key: HashMap<(i64, i64, String), String>,
    upstream_route_gate_diagnosis: Option<UpstreamRouteGateDiagnosis>,
    /// Accounts that answer with the vendor-aligned mock profile. Kept beside
    /// the routes so callability checks can treat them like credentialed
    /// accounts without teaching `UpstreamAccountRoute` about the mock.
    mock_account_ids: BTreeSet<i64>,
    /// Accounts opted out of billing / Token Bank deductions. Mirrors
    /// `ai_upstream_account.billing_enabled = false`; absent means enabled.
    billing_disabled_account_ids: BTreeSet<i64>,
}

impl InMemoryPricingCatalog {
    pub fn add_vendor(&mut self, vendor: ModelVendorDefinition) {
        self.vendors.push(vendor);
    }

    pub fn add_model(&mut self, model: AiModel) {
        self.models.push(model);
    }

    pub fn add_model_upstream_route(&mut self, route: ModelUpstreamRoute) {
        self.model_upstream_routes.push(route);
    }

    pub fn add_upstream_account_route(&mut self, route: UpstreamAccountRoute) {
        self.upstream_account_routes
            .retain(|existing| !same_upstream_account_route_identity(existing, &route));
        self.upstream_account_routes.push(route);
    }

    /// Marks an account as mock-enabled for callability checks.
    pub fn add_mock_account(&mut self, account_id: i64) {
        self.mock_account_ids.insert(account_id);
    }

    /// Sets whether an account participates in billing / Token Bank
    /// deductions for in-memory tests (default enabled).
    pub fn set_account_billing_enabled(&mut self, account_id: i64, enabled: bool) {
        if enabled {
            self.billing_disabled_account_ids.remove(&account_id);
        } else {
            self.billing_disabled_account_ids.insert(account_id);
        }
    }

    pub fn add_model_mapping(&mut self, rule: ModelMappingRule) {
        self.model_mappings.push(rule);
    }

    pub fn add_plan(&mut self, plan: PricingPlan) {
        self.plans.push(plan);
    }

    pub fn add_upstream_account_group(&mut self, group: UpstreamAccountGroup) {
        self.upstream_account_groups.push(group);
    }

    /// Registers one user-scoped model routing rule
    /// (`ai_user_account_group_route`). The SQL catalog loads real rows; tests
    /// and in-memory fixtures use this.
    pub fn add_user_account_group_route(&mut self, route: crate::domain::UserAccountGroupRoute) {
        self.user_account_group_routes.retain(|existing| {
            !(existing.tenant_id == route.tenant_id
                && existing.organization_id == route.organization_id
                && existing.user_id == route.user_id
                && existing.scope == route.scope
                && existing.modality == route.modality
                && existing.vendor_code == route.vendor_code
                && existing.model == route.model
                && existing.account_group_id == route.account_group_id)
        });
        self.user_account_group_routes.push(route);
    }

    /// Registers the modality scope of an already-added account group so
    /// session traffic selects it as a per-modality default. Tests and
    /// in-memory fixtures use this; the SQL catalog loads the real
    /// `group_type` / `modalities` columns.
    pub fn set_upstream_account_group_modality_scope(
        &mut self,
        group_id: i64,
        scope: crate::domain::AccountGroupModalityScope,
    ) {
        self.group_modality_scopes.insert(group_id, scope);
    }

    pub fn update_group_sale_multiplier(
        &mut self,
        group_id: i64,
        multiplier: crate::domain::DecimalValue,
    ) {
        if let Some(group) = self
            .upstream_account_groups
            .iter_mut()
            .find(|group| group.id == group_id)
        {
            group.sale_multiplier = multiplier;
        }
    }

    pub fn add_api_key(&mut self, api_key: GatewayApiKey) {
        self.api_keys.retain(|item| item.id != api_key.id);
        self.api_keys.push(api_key);
    }

    pub fn add_access_policy(&mut self, policy: GatewayAccessPolicy) {
        self.access_policies.push(policy);
    }

    pub fn add_quota_policy(&mut self, policy: QuotaPolicy) {
        self.quota_policies.push(policy);
    }

    pub fn add_gateway_risk_rule(&mut self, rule: GatewayRiskRule) {
        self.gateway_risk_rules.push(rule);
    }

    pub fn add_upstream_account_group_metric_snapshot(
        &mut self,
        snapshot: UpstreamAccountGroupMetricSnapshot,
    ) {
        self.upstream_account_group_metric_snapshots.push(snapshot);
    }

    pub fn add_price(&mut self, price: ModelPrice) {
        self.prices.push(price);
    }

    pub fn set_supplier_model_access(&mut self, access: SupplierModelAccess) {
        self.set_supplier_model_access_for_scope(0, 0, access);
    }

    pub fn set_supplier_model_access_for_scope(
        &mut self,
        tenant_id: i64,
        organization_id: i64,
        access: SupplierModelAccess,
    ) {
        self.supplier_model_access.insert(
            (tenant_id, organization_id, access.supplier_code.clone()),
            access,
        );
    }

    pub fn set_supplier_default_base_url(&mut self, supplier_code: &str, url: &str) {
        self.set_supplier_default_base_url_for_scope(0, 0, supplier_code, url);
    }

    pub fn set_supplier_default_base_url_for_scope(
        &mut self,
        tenant_id: i64,
        organization_id: i64,
        supplier_code: &str,
        url: &str,
    ) {
        self.supplier_default_base_urls.insert(
            (tenant_id, organization_id, supplier_code.to_owned()),
            url.to_owned(),
        );
    }

    /// Declares the supplier business type (`official` / `relay`) so tests can
    /// exercise relay model addressing. The SQL snapshot loads this from
    /// `ai_upstream_supplier.supplier_type`.
    pub fn set_supplier_type(&mut self, supplier_code: &str, supplier_type: &str) {
        self.set_supplier_type_for_scope(0, 0, supplier_code, supplier_type);
    }

    pub fn set_supplier_type_for_scope(
        &mut self,
        tenant_id: i64,
        organization_id: i64,
        supplier_code: &str,
        supplier_type: &str,
    ) {
        self.supplier_type_by_code.insert(
            (
                tenant_id,
                organization_id,
                supplier_code.trim().to_ascii_lowercase(),
            ),
            supplier_type.trim().to_ascii_lowercase(),
        );
    }

    /// Declares one supplier-level protocol Base URL
    /// (`ai_upstream_supplier.protocols[].baseUrl`). The account-level
    /// precedence chain (`account.protocols` → account default → supplier
    /// protocol → supplier default → endpoint) then resolves in-memory exactly
    /// like the SQL snapshot.
    pub fn set_supplier_protocol_base_url(
        &mut self,
        supplier_code: &str,
        protocol_code: &str,
        base_url: &str,
    ) {
        let Some(protocol_code) = LlmProtocolCode::parse(protocol_code) else {
            return;
        };
        let protocols = self
            .supplier_protocol_base_urls
            .entry(supplier_code.to_owned())
            .or_default();
        protocols.retain(|config| config.protocol_code != protocol_code);
        protocols.push(AdminLlmProtocolConfig {
            protocol_code,
            base_url: base_url.to_owned(),
        });
    }

    pub fn set_account_default_base_url(&mut self, account_id: i64, base_url: &str) {
        if let Some(url) = (!base_url.trim().is_empty()).then(|| base_url.to_owned()) {
            self.account_default_base_urls.insert(account_id, url);
        } else {
            self.account_default_base_urls.remove(&account_id);
        }
    }

    /// Records the default billing region for a model within a
    /// tenant/organization scope. `(0, 0)` represents the global default.
    pub fn set_default_billing_region(
        &mut self,
        tenant_id: i64,
        organization_id: i64,
        catalog_key: &str,
        region_code: &str,
    ) {
        self.default_regions_by_key.insert(
            (tenant_id, organization_id, catalog_key.to_owned()),
            region_code.to_owned(),
        );
    }

    pub fn set_account_group_model_access(&mut self, access: AccountGroupModelAccess) {
        self.account_group_model_access
            .insert(access.group_id, access);
    }

    pub fn set_account_model_access(&mut self, access: AccountModelAccess) {
        self.account_model_access.insert(access.account_id, access);
    }

    /// Declares the support scope of one account group for tests that exercise
    /// the model -> candidate-group index.
    pub fn set_account_group_support_scope(
        &mut self,
        group_id: i64,
        scope: crate::domain::AccountGroupSupportScope,
    ) {
        self.support_scope_by_group.insert(group_id, scope);
    }

    /// Declares the supported-model scope of one group membership for tests
    /// that exercise the member-level override routing path.
    pub fn set_account_group_member_support_scope(
        &mut self,
        group_id: i64,
        account_id: i64,
        scope: crate::domain::AccountGroupSupportScope,
    ) {
        self.support_scope_by_group_member
            .insert((group_id, account_id), scope);
    }

    /// Stores the account-pool gate diagnosis reported by selection errors
    /// when the catalog holds zero upstream account routes.
    pub fn set_upstream_route_gate_diagnosis(
        &mut self,
        diagnosis: Option<UpstreamRouteGateDiagnosis>,
    ) {
        self.upstream_route_gate_diagnosis = diagnosis;
    }
}

fn same_upstream_account_route_identity(
    left: &UpstreamAccountRoute,
    right: &UpstreamAccountRoute,
) -> bool {
    left.supplier_code == right.supplier_code
        && left.account_id == right.account_id
        && left.credential_id == right.credential_id
        && left.endpoint_id == right.endpoint_id
        && left.base_url == right.base_url
        && normalized_region_code(&left.region_code)
            .eq_ignore_ascii_case(&normalized_region_code(&right.region_code))
}

fn normalized_region_code(value: &str) -> String {
    let value = value.trim();
    if value.is_empty() {
        "global".to_owned()
    } else {
        value.to_owned()
    }
}

impl PricingCatalog for InMemoryPricingCatalog {
    fn visit_models(&self, vendor_code: Option<&str>, visitor: &mut dyn FnMut(&AiModel) -> bool) {
        for model in self.models.iter().filter(|model| {
            model.is_publicly_active()
                && vendor_code
                    .map(|vendor_code| model.vendor_code == vendor_code)
                    .unwrap_or(true)
        }) {
            if !visitor(model) {
                break;
            }
        }
    }

    fn list_model_upstream_routes(&self, model: &str) -> Vec<ModelUpstreamRoute> {
        self.model_upstream_routes
            .iter()
            .filter(|route| catalog_key_matches_route_scope(&route.catalog_key, model))
            .cloned()
            .collect()
    }

    fn list_upstream_account_routes(&self) -> Vec<UpstreamAccountRoute> {
        self.upstream_account_routes.clone()
    }

    fn list_model_mappings(&self) -> Vec<ModelMappingRule> {
        self.model_mappings.clone()
    }

    fn list_api_keys(&self) -> Vec<GatewayApiKey> {
        self.api_keys.clone()
    }

    fn list_upstream_account_groups(&self) -> Vec<UpstreamAccountGroup> {
        self.upstream_account_groups.clone()
    }

    fn list_model_prices(
        &self,
        model: &str,
        price_side: PriceSide,
        billing_meter: BillingMeter,
    ) -> Vec<ModelPrice> {
        self.prices
            .iter()
            .filter(|price| {
                catalog_key_matches_price_scope(&price.catalog_key, model)
                    && price.price_side == price_side
                    && price.billing_meter == billing_meter
            })
            .cloned()
            .collect()
    }

    fn list_model_prices_for_side(&self, model: &str, price_side: PriceSide) -> Vec<ModelPrice> {
        self.prices
            .iter()
            .filter(|price| {
                catalog_key_matches_price_scope(&price.catalog_key, model)
                    && price.price_side == price_side
            })
            .cloned()
            .collect()
    }

    fn find_api_key(&self, api_key_id: i64) -> Option<GatewayApiKey> {
        self.api_keys
            .iter()
            .find(|api_key| api_key.id == api_key_id)
            .cloned()
    }

    fn find_api_key_by_hash(&self, key_hash: &str) -> Option<GatewayApiKey> {
        self.api_keys
            .iter()
            .find(|api_key| api_key.key_hash == key_hash)
            .cloned()
    }

    fn find_upstream_account_group(&self, group_id: i64) -> Option<UpstreamAccountGroup> {
        self.upstream_account_groups
            .iter()
            .find(|group| group.id == group_id)
            .cloned()
    }

    fn list_group_resource_prices(
        &self,
        _tenant_id: i64,
        _organization_id: i64,
        account_group_id: i64,
    ) -> Vec<crate::domain::GroupResourcePrice> {
        // Test fixtures are single-scope; the SQL snapshot (production) indexes
        // rows by `(tenant_id, organization_id, account_group_id)` and returns
        // an empty list for any out-of-scope lookup.
        self.group_resource_prices
            .iter()
            .filter(|price| price.account_group_id == account_group_id)
            .cloned()
            .collect()
    }

    fn find_access_policy(&self, policy_id: i64) -> Option<GatewayAccessPolicy> {
        self.access_policies
            .iter()
            .find(|policy| policy.id == policy_id)
            .cloned()
    }

    fn find_quota_policy(&self, policy_id: i64) -> Option<QuotaPolicy> {
        self.quota_policies
            .iter()
            .find(|policy| policy.id == policy_id)
            .cloned()
    }

    fn list_gateway_risk_rules(&self) -> Vec<GatewayRiskRule> {
        self.gateway_risk_rules.clone()
    }

    fn find_latest_upstream_account_group_metric_snapshot(
        &self,
        group_id: i64,
    ) -> Option<UpstreamAccountGroupMetricSnapshot> {
        self.upstream_account_group_metric_snapshots
            .iter()
            .find(|snapshot| snapshot.account_group_id == group_id)
            .cloned()
    }

    fn find_pricing_plan(&self, plan_code: &str) -> Option<PricingPlan> {
        self.plans
            .iter()
            .find(|plan| plan.plan_code == plan_code)
            .cloned()
    }

    fn find_model(&self, model: &str) -> Option<AiModel> {
        let model = model.trim();
        self.models
            .iter()
            .find(|candidate| candidate.catalog_key == model && candidate.is_publicly_active())
            .cloned()
    }

    fn find_vendor(&self, vendor_code: &str) -> Option<ModelVendorDefinition> {
        self.vendors
            .iter()
            .find(|vendor| vendor.vendor_code == vendor_code)
            .cloned()
    }

    fn resolve_model_mapping(
        &self,
        source_model: &str,
        context: &ResolveModelMappingContext,
    ) -> Option<ModelMappingRule> {
        resolve_model_mapping_from_rules(&self.model_mappings, source_model, context)
    }

    fn find_model_upstream_route(
        &self,
        model: &str,
        supplier_code: &str,
    ) -> Option<ModelUpstreamRoute> {
        self.model_upstream_routes
            .iter()
            .find(|route| {
                catalog_key_matches_route_scope(&route.catalog_key, model)
                    && route.supplier_code == supplier_code
            })
            .cloned()
    }

    fn find_model_price(
        &self,
        model: &str,
        price_side: PriceSide,
        billing_meter: BillingMeter,
        supplier_code: Option<&str>,
        pricing_plan_code: Option<&str>,
    ) -> Option<ModelPrice> {
        self.prices
            .iter()
            .find(|price| {
                catalog_key_matches_price_scope(&price.catalog_key, model)
                    && price.price_side == price_side
                    && price.billing_meter == billing_meter
                    && option_matches(price.supplier_code.as_deref(), supplier_code)
                    && option_matches(price.pricing_plan_code.as_deref(), pricing_plan_code)
            })
            .cloned()
    }
}

impl UpstreamAccountRouteCatalog for InMemoryPricingCatalog {
    fn shared_upstream_account_routes(&self) -> Arc<[UpstreamAccountRoute]> {
        self.upstream_account_routes.clone().into()
    }

    fn account_mock_enabled(&self, account_id: i64) -> bool {
        self.mock_account_ids.contains(&account_id)
    }

    fn account_billing_enabled(&self, account_id: i64) -> bool {
        !self.billing_disabled_account_ids.contains(&account_id)
    }

    fn list_session_account_groups(&self) -> Vec<crate::domain::SessionAccountGroup> {
        self.upstream_account_groups
            .iter()
            .cloned()
            .map(|group| {
                let scope = self
                    .group_modality_scopes
                    .get(&group.id)
                    .cloned()
                    .unwrap_or_default();
                crate::domain::SessionAccountGroup::new(group, scope)
            })
            .collect()
    }

    fn list_user_account_group_routes(&self) -> Vec<crate::domain::UserAccountGroupRoute> {
        self.user_account_group_routes.clone()
    }

    fn upstream_route_gate_diagnosis(&self) -> Option<UpstreamRouteGateDiagnosis> {
        self.upstream_route_gate_diagnosis
    }

    fn account_group_model_access(&self, group_id: i64) -> Option<AccountGroupModelAccess> {
        self.account_group_model_access.get(&group_id).cloned()
    }

    fn supported_group_ids_for_model(
        &self,
        model_keys: &[&str],
    ) -> std::collections::BTreeSet<i64> {
        // Delegates to the domain predicate so the in-memory catalog and the
        // SQL indexes cannot drift: `supports()` is the single definition of
        // what a declaration covers.
        let mut ids = std::collections::BTreeSet::new();
        for (group_id, scope) in &self.support_scope_by_group {
            let matched = model_keys.iter().any(|key| {
                let key = key.trim();
                if key.is_empty() {
                    return false;
                }
                match key.split_once('/') {
                    Some((vendor, bare)) => scope.allows(vendor, bare),
                    // A bare model id carries no vendor, so only a model entry
                    // can answer for it. Falling back to the vendor list here
                    // would let `supported_vendors: ["openai"]` serve every
                    // OpenAI model even when `supported_models` narrowed that
                    // vendor to one model.
                    None => scope
                        .models
                        .iter()
                        .any(|entry| scope.allows(&entry.vendor_code, key)),
                }
            });
            if matched {
                ids.insert(*group_id);
            }
        }
        ids
    }

    fn account_group_support_scope(
        &self,
        group_id: i64,
    ) -> Option<crate::domain::AccountGroupSupportScope> {
        self.support_scope_by_group.get(&group_id).cloned()
    }

    fn account_group_member_support_scope(
        &self,
        group_id: i64,
        account_id: i64,
    ) -> Option<crate::domain::AccountGroupSupportScope> {
        self.support_scope_by_group_member
            .get(&(group_id, account_id))
            .cloned()
    }

    fn supplier_model_access(
        &self,
        supplier_code: &str,
        tenant_id: i64,
        organization_id: i64,
    ) -> Option<SupplierModelAccess> {
        self.supplier_model_access
            .get(&(tenant_id, organization_id, supplier_code.to_owned()))
            .or_else(|| {
                self.supplier_model_access
                    .get(&(0, 0, supplier_code.to_owned()))
            })
            .cloned()
    }

    fn account_model_access(&self, account_id: i64) -> Option<AccountModelAccess> {
        self.account_model_access.get(&account_id).cloned()
    }

    fn supplier_default_base_url(
        &self,
        supplier_code: &str,
        tenant_id: i64,
        organization_id: i64,
    ) -> Option<String> {
        self.supplier_default_base_urls
            .get(&(tenant_id, organization_id, supplier_code.to_owned()))
            .or_else(|| {
                self.supplier_default_base_urls
                    .get(&(0, 0, supplier_code.to_owned()))
            })
            .cloned()
    }

    fn supplier_type(
        &self,
        supplier_code: &str,
        tenant_id: i64,
        organization_id: i64,
    ) -> Option<String> {
        let code = supplier_code.trim().to_ascii_lowercase();
        self.supplier_type_by_code
            .get(&(tenant_id, organization_id, code.clone()))
            .or_else(|| self.supplier_type_by_code.get(&(0, 0, code)))
            .cloned()
    }

    fn account_base_url_config(&self, account_id: i64) -> Option<AccountBaseUrlConfig> {
        let supplier_code = self
            .upstream_account_routes
            .iter()
            .find(|route| route.account_id == account_id)
            .map(|route| route.supplier_code.as_str())?;
        let supplier_protocol_base_urls = self
            .supplier_protocol_base_urls
            .get(supplier_code)
            .cloned()
            .unwrap_or_default();
        let account_default_base_url = self.account_default_base_urls.get(&account_id).cloned();
        if supplier_protocol_base_urls.is_empty() && account_default_base_url.is_none() {
            return None;
        }
        Some(AccountBaseUrlConfig {
            account_default_base_url,
            supplier_protocol_base_urls,
            ..Default::default()
        })
    }
}

impl PricingDefaultRegionProvider for InMemoryPricingCatalog {
    fn default_billing_region(
        &self,
        tenant_id: i64,
        organization_id: i64,
        catalog_key: &str,
    ) -> Option<String> {
        if let Some(region) = self
            .default_regions_by_key
            .get(&(tenant_id, organization_id, catalog_key.to_owned()))
        {
            return Some(region.clone());
        }
        if tenant_id > 0 && organization_id != 0 {
            if let Some(region) = self
                .default_regions_by_key
                .get(&(tenant_id, 0, catalog_key.to_owned()))
            {
                return Some(region.clone());
            }
        }
        self.default_regions_by_key
            .get(&(0, 0, catalog_key.to_owned()))
            .cloned()
    }
}

pub(crate) fn resolve_model_mapping_from_rules(
    rules: &[ModelMappingRule],
    source_model: &str,
    context: &ResolveModelMappingContext,
) -> Option<ModelMappingRule> {
    [
        ModelMappingBindingType::UpstreamAccount,
        ModelMappingBindingType::UpstreamAccountGroup,
        ModelMappingBindingType::SupplierEndpoint,
        ModelMappingBindingType::UpstreamSupplier,
        ModelMappingBindingType::Vendor,
        ModelMappingBindingType::Global,
    ]
    .into_iter()
    .find_map(|binding_type| {
        rules
            .iter()
            .filter(|rule| model_mapping_rule_matches(rule, binding_type, source_model, context))
            .min_by_key(|rule| {
                (
                    rule.binding_sort_order,
                    rule.item_sort_order,
                    std::cmp::Reverse(rule.id),
                )
            })
            .cloned()
    })
}

fn model_mapping_rule_matches(
    rule: &ModelMappingRule,
    binding_type: ModelMappingBindingType,
    source_model: &str,
    context: &ResolveModelMappingContext,
) -> bool {
    if rule.binding_type != binding_type || !model_mapping_source_matches(rule, source_model) {
        return false;
    }
    match binding_type {
        ModelMappingBindingType::UpstreamAccount => binding_id_or_code_matches(
            context.account_id,
            context.account_code.as_deref(),
            rule.binding_id,
            rule.binding_code.as_deref(),
        ),
        ModelMappingBindingType::UpstreamAccountGroup => binding_id_or_code_matches(
            context.account_group_id,
            context.account_group_code.as_deref(),
            rule.binding_id,
            rule.binding_code.as_deref(),
        ),
        ModelMappingBindingType::UpstreamSupplier => binding_id_or_code_matches(
            context.supplier_id,
            context.supplier_code.as_deref(),
            rule.binding_id,
            rule.binding_code.as_deref(),
        ),
        ModelMappingBindingType::SupplierEndpoint => binding_id_or_code_matches(
            context.endpoint_id,
            context.endpoint_code.as_deref(),
            rule.binding_id,
            rule.binding_code.as_deref(),
        ),
        ModelMappingBindingType::Vendor => {
            binding_code_matches(context.vendor_code.as_deref(), rule.binding_code.as_deref())
        }
        ModelMappingBindingType::Global => true,
    }
}

fn model_mapping_source_matches(rule: &ModelMappingRule, source_model: &str) -> bool {
    let source_model = source_model.trim();
    if source_model.is_empty() {
        return false;
    }
    rule.source_catalog_key
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(|catalog_key| catalog_key == source_model)
        .unwrap_or_else(|| rule.source_model.trim() == source_model)
        || rule.source_model.trim() == source_model
}

fn binding_id_or_code_matches(
    actual_id: Option<i64>,
    actual_code: Option<&str>,
    expected_id: Option<i64>,
    expected_code: Option<&str>,
) -> bool {
    actual_id
        .zip(expected_id)
        .map(|(actual, expected)| actual == expected)
        .unwrap_or(false)
        || binding_code_matches(actual_code, expected_code)
}

fn binding_code_matches(actual_code: Option<&str>, expected_code: Option<&str>) -> bool {
    actual_code
        .zip(expected_code)
        .map(|(actual, expected)| actual.trim() == expected.trim())
        .unwrap_or(false)
}

fn option_matches(actual: Option<&str>, expected: Option<&str>) -> bool {
    match expected {
        Some(expected) => actual == Some(expected),
        None => actual.is_none(),
    }
}

fn catalog_key_matches_route_scope(candidate: &str, model_key: &str) -> bool {
    candidate.trim() == model_key.trim()
}

fn catalog_key_matches_price_scope(candidate: &str, model_key: &str) -> bool {
    candidate.trim() == model_key.trim()
}
