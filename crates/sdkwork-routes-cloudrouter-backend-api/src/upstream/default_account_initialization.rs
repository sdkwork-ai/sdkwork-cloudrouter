//! Backend-owned one-click initialization of default upstream accounts.
//!
//! One idempotent call prepares a fresh tenant + organization for routing:
//!
//! 1. seeds the bundled official vendor suppliers plus the SDKWork / BirdCoder
//!    relay suppliers (`upstreamSuppliers.initialize` rules);
//! 2. plans and creates the official 1.0x modality groups derived from the
//!    `sdkwork-models` catalog;
//! 3. plans and creates per-brand relay 1.0x groups covering LLM, video, image,
//!    music, voice and sound-effect models;
//! 4. creates the missing `{vendor}-default` official accounts and
//!    `{supplier}-default` relay accounts, bound to those 1.0x groups.
//!
//! Existing suppliers, groups and accounts are preserved; a repeated call only
//! creates what is still missing.

use std::collections::{BTreeMap, BTreeSet, HashSet};

use axum::extract::rejection::JsonRejection;
use axum::extract::State;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use sdkwork_cloudrouter_router_service::api::admin_sql_subject::RequiredAdminSqlScopedSubject;
use sdkwork_cloudrouter_router_service::domain::{catalog_vendor_code, DEFAULT_ACCOUNT_GROUP_CODE};
use sdkwork_cloudrouter_router_service::infrastructure::sql::ai_routing_seed::{
    default_mixed_group_resource_group_codes, default_official_vendor_resource_group_code,
    default_relay_resource_group_codes, default_supplier_resource_group_codes,
};
use sdkwork_cloudrouter_router_service::ports::{
    AdminUpstreamAccountGroupItem, AdminUpstreamAccountGroupMemberInput,
    AdminUpstreamAccountMembershipInput, AdminUpstreamListQuery, AdminUpstreamModelListEntry,
    AdminUpstreamResourceInput, AdminUpstreamSubject, AdminUpstreamSupplierItem,
    SaveAdminUpstreamAccountCommand, SaveAdminUpstreamAccountGroupCommand,
};
use sdkwork_models_contract_service::{
    AdminAiModelItem, AdminModelSubject, AdminModelVendorItem, ListAdminModelVendorsQuery,
};
use sdkwork_utils_rust::SdkWorkResultCode;
use serde::{Deserialize, Serialize};

use super::model_catalog::{load_active_models, normalized_model_kind};
use super::official_group_initialization::{
    build_official_group_plan, list_existing_groups, list_occupied_group_codes,
    model_store_unavailable,
};
use super::shared::{
    decode_json, domain_error, item_response, problem, requested_at, subject, UpstreamState,
};

const MAX_LIST_PAGE_SIZE: i64 = 200;
const MAX_INITIALIZATION_PAGES: i64 = 100;

/// Bundled relay suppliers that receive a default relay account. `brand` keys
/// the relay group family (`relay.<brand>.<modality>.1x`).
const DEFAULT_RELAY_SUPPLIERS: [(&str, &str, &str); 5] = [
    ("sdkwork-global", "sdkwork", "SDKWork"),
    ("sdkwork-cn", "sdkwork", "SDKWork"),
    ("birdcoder-global", "birdcoder", "BirdCoder"),
    ("birdcoder-cn", "birdcoder", "BirdCoder"),
    ("antdigital", "antdigital", "AntDigital MaaS"),
];

struct RelayGroupShape {
    code: &'static str,
    group_type: &'static str,
    modalities: &'static [&'static str],
    model_kinds: &'static [&'static str],
    label_zh: &'static str,
    label_en: &'static str,
}

/// Relay modality groups. Voice and sound effects stay separate groups because
/// the catalog classifies them as distinct model kinds even though both share
/// the `audio` group type.
const RELAY_GROUP_SHAPES: [RelayGroupShape; 6] = [
    RelayGroupShape {
        code: "llm",
        group_type: "llm",
        modalities: &["text"],
        model_kinds: &["chat"],
        label_zh: "LLM",
        label_en: "LLM",
    },
    RelayGroupShape {
        code: "video",
        group_type: "video",
        modalities: &["video"],
        model_kinds: &["video"],
        label_zh: "视频",
        label_en: "Video",
    },
    RelayGroupShape {
        code: "image",
        group_type: "image",
        modalities: &["image"],
        model_kinds: &["image"],
        label_zh: "图片",
        label_en: "Image",
    },
    RelayGroupShape {
        code: "music",
        group_type: "music",
        modalities: &["music"],
        model_kinds: &["music"],
        label_zh: "音乐",
        label_en: "Music",
    },
    RelayGroupShape {
        code: "audio",
        group_type: "audio",
        modalities: &["audio"],
        model_kinds: &["audio"],
        label_zh: "声音",
        label_en: "Voice",
    },
    RelayGroupShape {
        code: "sound-effect",
        group_type: "audio",
        modalities: &["audio"],
        model_kinds: &["sound-effect"],
        label_zh: "音效",
        label_en: "Sound Effects",
    },
];

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct InitializeDefaultAccountsRequest {
    locale: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DefaultAccountInitializationItem {
    vendor_code: String,
    vendor_name: String,
    supplier_code: String,
    supplier_type: String,
    account_code: String,
    account_name: String,
    group_codes: Vec<String>,
    status: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct DefaultAccountInitializationResponse {
    locale: String,
    suppliers_total: i32,
    suppliers_created: i32,
    suppliers_updated: i32,
    suppliers_skipped: i32,
    groups_created: i32,
    groups_skipped: i32,
    accounts_created: i32,
    accounts_skipped: i32,
    items: Vec<DefaultAccountInitializationItem>,
}

struct DefaultAccountPlan {
    vendor_code: String,
    vendor_name: String,
    supplier: AdminUpstreamSupplierItem,
    account_code: String,
    account_name: String,
    group_codes: Vec<String>,
    group_ids: Vec<i64>,
    already_exists: bool,
}

fn uses_chinese_locale(locale: &str) -> bool {
    locale.trim().to_ascii_lowercase().starts_with("zh")
}

fn normalized_code(value: &str) -> String {
    value.trim().to_ascii_lowercase()
}

fn sale_multiplier_is_one(value: &str) -> bool {
    value
        .trim()
        .parse::<f64>()
        .is_ok_and(|multiplier| (multiplier - 1.0).abs() < 1e-9)
}

fn group_declares_vendor(group: &AdminUpstreamAccountGroupItem, vendor_code: &str) -> bool {
    let normalized = normalized_code(vendor_code);
    let catalog_vendor = normalized_code(catalog_vendor_code(&normalized));
    group
        .supported_vendors
        .iter()
        .chain(
            group
                .supported_models
                .iter()
                .map(|entry| &entry.vendor_code),
        )
        .chain(group.model_whitelist.iter().map(|entry| &entry.vendor_code))
        .any(|code| {
            let code = normalized_code(code);
            code == normalized || code == catalog_vendor
        })
}

#[cfg(test)]
fn relay_brand_for_account(account_code: &str) -> Option<&'static str> {
    let normalized = normalized_code(account_code);
    DEFAULT_RELAY_SUPPLIERS
        .iter()
        .find(|(supplier_code, _, _)| normalized == format!("{supplier_code}-default"))
        .map(|(_, brand, _)| *brand)
}

fn default_account_name(label: &str, locale: &str) -> String {
    if uses_chinese_locale(locale) {
        format!("{label} 默认账号")
    } else {
        format!("{label} Default")
    }
}

fn relay_group_label(brand: &str, shape: &RelayGroupShape, locale: &str) -> (String, String) {
    let brand_display = DEFAULT_RELAY_SUPPLIERS
        .iter()
        .find(|(_, key, _)| *key == brand)
        .map(|(_, _, display)| *display)
        .unwrap_or(brand);
    if uses_chinese_locale(locale) {
        (
            format!("{brand_display} 中转站{} 1.0倍率分组", shape.label_zh),
            format!(
                "{} 中转站 {} 1.0 倍率分组：覆盖 sdkwork-models 目录中的 {} 模型。",
                brand_display, shape.label_en, shape.label_en
            ),
        )
    } else {
        (
            format!("{brand_display} Relay {} 1.0x Group", shape.label_en),
            format!(
                "{brand_display} relay {} 1.0x group covering the {} models in the sdkwork-models catalog.",
                shape.label_en, shape.label_en
            ),
        )
    }
}

fn relay_group_satisfies_shape(
    group: &AdminUpstreamAccountGroupItem,
    brand: &str,
    shape: &RelayGroupShape,
) -> bool {
    if group.status != 1
        || !sale_multiplier_is_one(&group.sale_multiplier)
        || !group
            .group_type
            .trim()
            .eq_ignore_ascii_case(shape.group_type)
    {
        return false;
    }
    let prefix = normalized_code(&format!("relay.{brand}.{}", shape.code));
    let code = normalized_code(&group.group_code);
    code.strip_prefix(&prefix)
        .is_some_and(|suffix| suffix == ".1x" || suffix.starts_with(".1x-"))
}

/// Plans the scope's mixed default group when the scope has none yet.
///
/// One-click initialization creates vendor-specific and relay-specific groups,
/// which alone leave organization-scoped sessions with no default selector
/// target; a mixed default group mirrors the installer's tenant-level
/// `default-group` and gives signed-in sessions of every modality a routing
/// entry point bound to the scope's own accounts.
fn build_default_mixed_group_command(
    existing_groups: &[AdminUpstreamAccountGroupItem],
    occupied_group_codes: &HashSet<String>,
    subject: &AdminUpstreamSubject,
    locale: &str,
    requested_at: String,
) -> Option<SaveAdminUpstreamAccountGroupCommand> {
    if existing_groups.iter().any(|group| {
        group.status == 1
            && (group.is_default
                || normalized_code(&group.group_code)
                    == normalized_code(DEFAULT_ACCOUNT_GROUP_CODE))
    }) {
        return None;
    }
    let mut used_codes: BTreeSet<String> = existing_groups
        .iter()
        .map(|group| normalized_code(&group.group_code))
        .chain(
            occupied_group_codes
                .iter()
                .map(|code| normalized_code(code)),
        )
        .collect();
    let base_code = DEFAULT_ACCOUNT_GROUP_CODE.to_owned();
    let mut group_code = base_code.clone();
    let mut suffix = 2;
    while !used_codes.insert(normalized_code(&group_code)) {
        group_code = format!("{base_code}-{suffix}");
        suffix += 1;
    }
    let (group_name, description) = if uses_chinese_locale(locale) {
        (
            "账号默认分组".to_owned(),
            "初始化创建的默认混合分组，统一承载当前作用域内已初始化的上游账号。".to_owned(),
        )
    } else {
        (
            "Default Account Group".to_owned(),
            "Default mixed group created during initialization to carry the scope's initialized upstream accounts."
                .to_owned(),
        )
    };
    Some(SaveAdminUpstreamAccountGroupCommand {
        subject: subject.clone(),
        account_group_id: None,
        expected_version: None,
        uuid: sdkwork_utils_rust::uuid(),
        group_code,
        group_name,
        description: Some(description),
        group_type: "mixed".to_owned(),
        routing_strategy: "least_cost".to_owned(),
        fallback_mode: "cross_supplier".to_owned(),
        priority: 100,
        sale_multiplier: "1.0".to_owned(),
        environment: Some(1),
        supported_vendors: Vec::new(),
        supported_models: Vec::new(),
        modalities: Vec::new(),
        tags: vec!["default".to_owned()],
        model_blacklist: Vec::new(),
        model_whitelist: Vec::new(),
        billing_policy: None,
        billing_schedule: Default::default(),
        is_default: true,
        status: 1,
        requested_at,
    })
}

fn group_resource_group_codes(group: &AdminUpstreamAccountGroupItem) -> Vec<&'static str> {
    let code = normalized_code(&group.group_code);
    if code == normalized_code(DEFAULT_ACCOUNT_GROUP_CODE)
        || (group.is_default && group.group_type.trim().eq_ignore_ascii_case("mixed"))
    {
        return default_mixed_group_resource_group_codes();
    }
    if code.starts_with("relay.")
        || group
            .tags
            .iter()
            .any(|tag| tag.trim().eq_ignore_ascii_case("recommended"))
    {
        return default_relay_resource_group_codes().to_vec();
    }
    if code.starts_with("official.")
        || group
            .tags
            .iter()
            .any(|tag| tag.trim().eq_ignore_ascii_case("official"))
    {
        let vendor = group
            .supported_vendors
            .first()
            .map(String::as_str)
            .or_else(|| {
                code.strip_prefix("official.")
                    .and_then(|rest| rest.split('.').next())
            });
        if let Some(resource_group_code) =
            vendor.and_then(default_official_vendor_resource_group_code)
        {
            return vec![resource_group_code];
        }
    }
    Vec::new()
}

fn resource_inputs(codes: &[&str]) -> Vec<AdminUpstreamResourceInput> {
    let mut seen = BTreeSet::new();
    codes
        .iter()
        .map(|code| code.trim())
        .filter(|code| !code.is_empty() && seen.insert(*code))
        .map(|code| AdminUpstreamResourceInput {
            resource_code: String::new(),
            resource_group_code: code.to_owned(),
            grant_type: "allow".to_owned(),
            priority: 100,
            status: 1,
        })
        .collect()
}

fn build_relay_group_commands(
    vendors: &[AdminModelVendorItem],
    models: &[AdminAiModelItem],
    existing_groups: &[AdminUpstreamAccountGroupItem],
    occupied_group_codes: &HashSet<String>,
    subject: &AdminUpstreamSubject,
    locale: &str,
) -> Vec<SaveAdminUpstreamAccountGroupCommand> {
    let mut vendor_names: BTreeMap<String, String> = BTreeMap::new();
    for vendor in vendors {
        let code = normalized_code(&vendor.vendor_code);
        let name = vendor.name.trim();
        if !code.is_empty() && !name.is_empty() {
            vendor_names.insert(code, name.to_owned());
        }
    }
    let mut models_by_vendor: BTreeMap<String, Vec<(String, &'static str)>> = BTreeMap::new();
    for model in models {
        let code = normalized_code(&model.vendor_code);
        let name = model.model.trim();
        if code.is_empty() || name.is_empty() {
            continue;
        }
        vendor_names
            .entry(code.clone())
            .or_insert_with(|| code.clone());
        models_by_vendor
            .entry(code)
            .or_default()
            .push((name.to_owned(), normalized_model_kind(&model.model_type)));
    }

    let mut used_codes: BTreeSet<String> = existing_groups
        .iter()
        .map(|group| normalized_code(&group.group_code))
        .chain(
            occupied_group_codes
                .iter()
                .map(|code| normalized_code(code)),
        )
        .collect();
    let mut commands = Vec::new();
    let requested_at = requested_at();
    let mut brands: BTreeSet<&str> = BTreeSet::new();
    for (_, brand, _) in DEFAULT_RELAY_SUPPLIERS {
        brands.insert(brand);
    }
    for brand in brands {
        for shape in &RELAY_GROUP_SHAPES {
            let mut entries: Vec<AdminUpstreamModelListEntry> = Vec::new();
            for (vendor_code, shape_models) in &models_by_vendor {
                let mut seen: BTreeSet<String> = BTreeSet::new();
                let mut names: Vec<String> = Vec::new();
                for (name, kind) in shape_models {
                    if !shape.model_kinds.contains(kind) {
                        continue;
                    }
                    if seen.insert(name.to_ascii_lowercase()) {
                        names.push(name.clone());
                    }
                }
                if !names.is_empty() {
                    entries.push(AdminUpstreamModelListEntry {
                        vendor_code: vendor_code.clone(),
                        models: names,
                    });
                }
            }
            if entries.is_empty() {
                continue;
            }
            // An existing relay group only satisfies the plan while it is
            // active and charges the default 1.0x rate; a disabled or repriced
            // operator group is preserved untouched and a fresh 1.0x group is
            // planned beside it so the default account stays routable.
            if existing_groups
                .iter()
                .any(|group| relay_group_satisfies_shape(group, brand, shape))
            {
                continue;
            }
            let base_code = format!("relay.{brand}.{}.1x", shape.code);
            let mut group_code = base_code.clone();
            let mut suffix = 2;
            while !used_codes.insert(normalized_code(&group_code)) {
                group_code = format!("{base_code}-{suffix}");
                suffix += 1;
            }
            let (group_name, description) = relay_group_label(brand, shape, locale);
            commands.push(SaveAdminUpstreamAccountGroupCommand {
                subject: subject.clone(),
                account_group_id: None,
                expected_version: None,
                uuid: sdkwork_utils_rust::uuid(),
                group_code,
                group_name,
                description: Some(description),
                group_type: shape.group_type.to_owned(),
                routing_strategy: "least_cost".to_owned(),
                fallback_mode: "cross_supplier".to_owned(),
                priority: 100,
                sale_multiplier: "1.0".to_owned(),
                environment: Some(1),
                supported_vendors: entries
                    .iter()
                    .map(|entry| entry.vendor_code.clone())
                    .collect(),
                supported_models: entries,
                modalities: shape
                    .modalities
                    .iter()
                    .map(|value| (*value).to_owned())
                    .collect(),
                tags: vec!["recommended".to_owned()],
                model_blacklist: Vec::new(),
                model_whitelist: Vec::new(),
                billing_policy: None,
                billing_schedule: Default::default(),
                is_default: false,
                status: 1,
                requested_at: requested_at.clone(),
            });
        }
    }
    commands
}

fn build_default_account_plans(
    vendors: &[AdminModelVendorItem],
    suppliers: &[AdminUpstreamSupplierItem],
    groups: &[AdminUpstreamAccountGroupItem],
    existing_account_codes: &HashSet<String>,
    locale: &str,
) -> Vec<DefaultAccountPlan> {
    let mut vendor_names: BTreeMap<String, String> = BTreeMap::new();
    for vendor in vendors {
        let code = normalized_code(&vendor.vendor_code);
        let name = vendor.name.trim();
        if !code.is_empty() && !name.is_empty() {
            vendor_names.insert(code, name.to_owned());
        }
    }

    let mut plans = Vec::new();
    let mut handled_vendors: HashSet<String> = HashSet::new();
    for supplier in suppliers {
        if supplier.status != 1 {
            continue;
        }
        if !supplier.supplier_type.eq_ignore_ascii_case("official") {
            continue;
        }
        let Some(raw_vendor) = supplier.default_vendor_code.as_deref() else {
            continue;
        };
        let vendor_code = normalized_code(raw_vendor);
        if vendor_code.is_empty() || !handled_vendors.insert(vendor_code.clone()) {
            continue;
        }
        let account_code = format!("{vendor_code}-default");
        let already_exists = existing_account_codes.contains(&normalized_code(&account_code));
        let vendor_name = vendor_names
            .get(&vendor_code)
            .cloned()
            .or_else(|| {
                let display = supplier.display_name.trim();
                (!display.is_empty()).then(|| display.to_owned())
            })
            .unwrap_or_else(|| vendor_code.clone());
        let mut memberships: Vec<&AdminUpstreamAccountGroupItem> = groups
            .iter()
            .filter(|group| {
                group.status == 1
                    && sale_multiplier_is_one(&group.sale_multiplier)
                    && normalized_code(&group.group_code) != "default-group"
                    && !normalized_code(&group.group_code).starts_with("relay.")
                    && group_declares_vendor(group, &vendor_code)
            })
            .collect();
        memberships.sort_by(|left, right| left.group_code.cmp(&right.group_code));
        plans.push(DefaultAccountPlan {
            vendor_code: vendor_code.clone(),
            vendor_name: vendor_name.clone(),
            supplier: supplier.clone(),
            account_code,
            account_name: default_account_name(&vendor_name, locale),
            group_codes: memberships
                .iter()
                .map(|group| group.group_code.clone())
                .collect(),
            group_ids: memberships.iter().map(|group| group.id).collect(),
            already_exists,
        });
    }

    for (supplier_code, brand, _) in DEFAULT_RELAY_SUPPLIERS {
        let Some(supplier) = suppliers.iter().find(|supplier| {
            supplier.status == 1
                && supplier.supplier_type.eq_ignore_ascii_case("relay")
                && normalized_code(&supplier.supplier_code) == supplier_code
        }) else {
            continue;
        };
        let account_code = format!("{supplier_code}-default");
        let already_exists = existing_account_codes.contains(&normalized_code(&account_code));
        let label = if supplier.display_name.trim().is_empty() {
            supplier.supplier_name.trim()
        } else {
            supplier.display_name.trim()
        };
        let prefix = format!("relay.{brand}.");
        let mut memberships: Vec<&AdminUpstreamAccountGroupItem> = groups
            .iter()
            .filter(|group| {
                group.status == 1
                    && sale_multiplier_is_one(&group.sale_multiplier)
                    && normalized_code(&group.group_code).starts_with(&prefix)
            })
            .collect();
        memberships.sort_by(|left, right| left.group_code.cmp(&right.group_code));
        plans.push(DefaultAccountPlan {
            vendor_code: supplier_code.to_owned(),
            vendor_name: label.to_owned(),
            supplier: supplier.clone(),
            account_code,
            account_name: default_account_name(label, locale),
            group_codes: memberships
                .iter()
                .map(|group| group.group_code.clone())
                .collect(),
            group_ids: memberships.iter().map(|group| group.id).collect(),
            already_exists,
        });
    }

    plans
}

fn default_account_command(
    subject: AdminUpstreamSubject,
    plan: &DefaultAccountPlan,
    requested_at: String,
) -> SaveAdminUpstreamAccountCommand {
    let billing_enabled = subject.organization_id == 0;
    SaveAdminUpstreamAccountCommand {
        subject,
        account_id: None,
        expected_version: None,
        uuid: sdkwork_utils_rust::uuid(),
        supplier_id: plan.supplier.id,
        preferred_endpoint_id: None,
        default_base_url: plan.supplier.default_base_url.clone(),
        protocols: Vec::new(),
        account_code: plan.account_code.clone(),
        account_name: plan.account_name.clone(),
        account_type: "standard".to_owned(),
        auth_method_code: "api_key".to_owned(),
        external_account_id: None,
        environment: Some(if plan.supplier.environment > 0 {
            plan.supplier.environment
        } else {
            1
        }),
        region_code: plan.supplier.region_code.clone(),
        quota_limit: None,
        upstream_balance_currency: None,
        contract_cost_multiplier: "1".to_owned(),
        rpm_limit: None,
        timeout_ms: None,
        status: 1,
        billing_mode: "prepay".to_owned(),
        billing_enabled: Some(billing_enabled),
        mock_enabled: Some(false),
        model_blacklist: Vec::new(),
        model_whitelist: Vec::new(),
        api_key: None,
        memberships: Some(
            plan.group_ids
                .iter()
                .map(|group_id| AdminUpstreamAccountMembershipInput {
                    group_id: *group_id,
                    priority: 100,
                    routing_weight: 100,
                    enabled: true,
                    supported_models: Vec::new(),
                })
                .collect(),
        ),
        requested_at,
    }
}

fn default_account_item(
    plan: DefaultAccountPlan,
    status: &str,
) -> DefaultAccountInitializationItem {
    DefaultAccountInitializationItem {
        vendor_code: plan.vendor_code,
        vendor_name: plan.vendor_name,
        supplier_code: plan.supplier.supplier_code,
        supplier_type: plan.supplier.supplier_type,
        account_code: plan.account_code,
        account_name: plan.account_name,
        group_codes: plan.group_codes,
        status: status.to_owned(),
    }
}

async fn list_all_suppliers(
    state: &UpstreamState,
    subject: &AdminUpstreamSubject,
) -> Result<Vec<AdminUpstreamSupplierItem>, Response> {
    let mut items = Vec::new();
    let mut page = 1_i64;
    loop {
        let result = state
            .store
            .list_suppliers(AdminUpstreamListQuery {
                subject: subject.clone(),
                q: None,
                vendor_code: None,
                supplier_type: None,
                page,
                page_size: MAX_LIST_PAGE_SIZE,
                offset: (page - 1).saturating_mul(MAX_LIST_PAGE_SIZE),
            })
            .await
            .map_err(domain_error)?;
        let fetched = result.items.len();
        items.extend(result.items);
        if fetched == 0
            || i64::try_from(items.len()).unwrap_or(i64::MAX) >= result.total
            || page >= MAX_INITIALIZATION_PAGES
        {
            break;
        }
        page += 1;
    }
    Ok(items)
}

async fn list_all_accounts(
    state: &UpstreamState,
    subject: &AdminUpstreamSubject,
) -> Result<Vec<sdkwork_cloudrouter_router_service::ports::AdminUpstreamAccountItem>, Response> {
    let mut items = Vec::new();
    let mut page = 1_i64;
    loop {
        let result = state
            .store
            .list_accounts(AdminUpstreamListQuery {
                subject: subject.clone(),
                q: None,
                vendor_code: None,
                supplier_type: None,
                page,
                page_size: MAX_LIST_PAGE_SIZE,
                offset: (page - 1).saturating_mul(MAX_LIST_PAGE_SIZE),
            })
            .await
            .map_err(domain_error)?;
        let fetched = result.items.len();
        items.extend(result.items);
        if fetched == 0
            || i64::try_from(items.len()).unwrap_or(i64::MAX) >= result.total
            || page >= MAX_INITIALIZATION_PAGES
        {
            break;
        }
        page += 1;
    }
    Ok(items)
}

/// Completes the scope so initialized groups and accounts are immediately
/// routable for signed-in sessions:
///
/// 1. every active account is joined to the scope's default account group;
/// 2. initialized suppliers receive their canonical resource-group grants;
/// 3. initialized official, relay and mixed default groups receive their
///    canonical resource-group grants.
///
/// Existing operator-managed grants and memberships are preserved: a target
/// that already carries active bindings is left untouched.
async fn ensure_scope_routing_ready(
    state: &UpstreamState,
    subject: &AdminUpstreamSubject,
    requested_at: &str,
) -> Result<(), Response> {
    let groups = list_existing_groups(state, subject).await?;
    let suppliers = list_all_suppliers(state, subject).await?;
    for supplier in suppliers.iter().filter(|supplier| supplier.status == 1) {
        let existing = state
            .store
            .list_supplier_resources(subject.clone(), supplier.id)
            .await
            .map_err(domain_error)?;
        if existing.iter().any(|item| item.status == 1) {
            continue;
        }
        let codes = default_supplier_resource_group_codes(
            supplier.supplier_type.as_str(),
            supplier.supplier_code.as_str(),
            supplier.default_vendor_code.as_deref(),
        );
        let items = resource_inputs(&codes);
        if items.is_empty() {
            continue;
        }
        state
            .store
            .replace_supplier_resources(
                subject.clone(),
                supplier.id,
                supplier.version,
                items,
                requested_at.to_owned(),
            )
            .await
            .map_err(domain_error)?;
    }

    for group in groups.iter().filter(|group| group.status == 1) {
        let existing = state
            .store
            .list_account_group_resources(subject.clone(), group.id)
            .await
            .map_err(domain_error)?;
        if existing.iter().any(|item| item.status == 1) {
            continue;
        }
        let codes = group_resource_group_codes(group);
        let items = resource_inputs(&codes);
        if items.is_empty() {
            continue;
        }
        state
            .store
            .replace_account_group_resources(
                subject.clone(),
                group.id,
                group.version,
                items,
                requested_at.to_owned(),
            )
            .await
            .map_err(domain_error)?;
    }

    // Membership replacement advances the group's optimistic version, so it
    // runs after the group resource-binding writes above and re-reads that
    // version instead of reusing the pre-binding snapshot.
    let groups_after_bindings = list_existing_groups(state, subject).await?;
    let default_group = groups_after_bindings.iter().find(|group| {
        group.status == 1
            && (group.is_default
                || normalized_code(&group.group_code)
                    == normalized_code(DEFAULT_ACCOUNT_GROUP_CODE))
    });
    if let Some(group) = default_group {
        let members = state
            .store
            .list_account_group_members(subject.clone(), group.id)
            .await
            .map_err(domain_error)?;
        let accounts = list_all_accounts(state, subject).await?;
        let active_accounts: Vec<_> = accounts
            .into_iter()
            .filter(|account| account.status == 1)
            .collect();
        let mut inputs: Vec<AdminUpstreamAccountGroupMemberInput> = members
            .iter()
            .filter(|member| member.status == 1 && member.enabled)
            .map(|member| AdminUpstreamAccountGroupMemberInput {
                account_id: member.account_id,
                priority: member.priority,
                routing_weight: member.routing_weight,
                enabled: member.enabled,
                status: member.status,
                supported_models: member.supported_models.clone(),
            })
            .collect();
        let existing_ids: HashSet<i64> = inputs.iter().map(|input| input.account_id).collect();
        let missing: Vec<_> = active_accounts
            .iter()
            .filter(|account| !existing_ids.contains(&account.id))
            .map(|account| AdminUpstreamAccountGroupMemberInput {
                account_id: account.id,
                priority: 100,
                routing_weight: 100,
                enabled: true,
                status: 1,
                supported_models: Vec::new(),
            })
            .collect();
        if !missing.is_empty() {
            inputs.extend(missing);
            state
                .store
                .replace_account_group_members(
                    subject.clone(),
                    group.id,
                    group.version,
                    inputs,
                    requested_at.to_owned(),
                )
                .await
                .map_err(domain_error)?;
        }
    }
    Ok(())
}

pub(super) async fn initialize_default_accounts(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    payload: Result<Json<InitializeDefaultAccountsRequest>, JsonRejection>,
) -> Response {
    let request = match decode_json(payload) {
        Ok(request) => request,
        Err(response) => return response.into_response(),
    };
    let Some(model_store) = state.model_store.clone() else {
        return model_store_unavailable();
    };
    let upstream_subject = subject(scoped);
    let locale = request.locale.unwrap_or_else(|| "en-US".to_owned());
    let requested = requested_at();

    let supplier_init = match state
        .store
        .initialize_suppliers(upstream_subject.clone(), requested.clone())
        .await
    {
        Ok(result) => result,
        Err(error) => return domain_error(error),
    };

    let model_subject = AdminModelSubject {
        tenant_id: upstream_subject.tenant_id,
        organization_id: upstream_subject.organization_id,
        operator_id: upstream_subject.operator_id,
        operator_type: upstream_subject.operator_type,
    };
    let vendors = match model_store
        .list_vendors(ListAdminModelVendorsQuery {
            subject: model_subject.clone(),
        })
        .await
    {
        Ok(vendors) => vendors,
        Err(_) => {
            return problem(
                SdkWorkResultCode::InternalError,
                "failed to load the model vendor catalog for default account initialization",
            )
            .into_response();
        }
    };
    let models = match load_active_models(&model_store, model_subject, &[]).await {
        Ok(models) => models,
        Err(_) => {
            return problem(
                SdkWorkResultCode::InternalError,
                "failed to load the model catalog for default account initialization",
            )
            .into_response();
        }
    };
    let existing_groups = match list_existing_groups(&state, &upstream_subject).await {
        Ok(groups) => groups,
        Err(response) => return response,
    };
    let occupied_group_codes = match list_occupied_group_codes(&state, &upstream_subject).await {
        Ok(codes) => codes,
        Err(response) => return response,
    };
    let (official_planned, _official_skipped) = build_official_group_plan(
        &vendors,
        &models,
        &existing_groups,
        &occupied_group_codes,
        &upstream_subject,
        &locale,
    );
    let relay_commands = build_relay_group_commands(
        &vendors,
        &models,
        &existing_groups,
        &occupied_group_codes,
        &upstream_subject,
        &locale,
    );
    let mut group_commands: Vec<SaveAdminUpstreamAccountGroupCommand> = Vec::new();
    if let Some(default_group) = build_default_mixed_group_command(
        &existing_groups,
        &occupied_group_codes,
        &upstream_subject,
        &locale,
        requested.clone(),
    ) {
        group_commands.push(default_group);
    }
    group_commands.extend(official_planned.into_iter().map(|planned| planned.command));
    let planned_group_count = group_commands.len() + relay_commands.len();
    group_commands.extend(relay_commands);
    let created_groups = if group_commands.is_empty() {
        Vec::new()
    } else {
        match state
            .store
            .initialize_official_account_groups(group_commands)
            .await
        {
            Ok(created) => created,
            Err(error) => return domain_error(error),
        }
    };
    let groups_after = match list_existing_groups(&state, &upstream_subject).await {
        Ok(groups) => groups,
        Err(response) => return response,
    };
    let suppliers = match list_all_suppliers(&state, &upstream_subject).await {
        Ok(suppliers) => suppliers,
        Err(response) => return response,
    };
    let existing_account_codes: HashSet<String> = match state
        .store
        .list_account_codes_including_deleted(upstream_subject.clone())
        .await
    {
        Ok(codes) => codes
            .into_iter()
            .map(|code| normalized_code(&code))
            .collect(),
        Err(error) => return domain_error(error),
    };
    let plans = build_default_account_plans(
        &vendors,
        &suppliers,
        &groups_after,
        &existing_account_codes,
        &locale,
    );

    let mut items: Vec<DefaultAccountInitializationItem> = Vec::new();
    let mut accounts_created = 0_i32;
    let mut accounts_skipped = 0_i32;
    for plan in plans {
        if plan.already_exists {
            accounts_skipped = accounts_skipped.saturating_add(1);
            items.push(default_account_item(plan, "skipped"));
            continue;
        }
        let command = default_account_command(upstream_subject.clone(), &plan, requested.clone());
        if let Err(error) = state.store.save_account(command).await {
            // Two concurrent one-click initializations can both observe an
            // absent default account; the scope-wide unique account_code makes
            // the slower writer fail with a conflict. Treat that as the
            // idempotent skip it is once the competing row is visible.
            if error.is_conflict() {
                match state
                    .store
                    .list_account_codes_including_deleted(upstream_subject.clone())
                    .await
                {
                    Ok(codes)
                        if codes.iter().any(|code| {
                            normalized_code(code) == normalized_code(&plan.account_code)
                        }) =>
                    {
                        accounts_skipped = accounts_skipped.saturating_add(1);
                        items.push(default_account_item(plan, "skipped"));
                        continue;
                    }
                    Ok(_) => {}
                    Err(recheck_error) => return domain_error(recheck_error),
                }
            }
            tracing::warn!(
                operation_id = "upstreamAccounts.initializeDefaults",
                account_code = %plan.account_code,
                supplier_code = %plan.supplier.supplier_code,
                group_count = plan.group_ids.len(),
                error = %error,
                "default account initialization failed while saving an account"
            );
            return domain_error(error);
        }
        accounts_created = accounts_created.saturating_add(1);
        items.push(default_account_item(plan, "created"));
    }

    if let Err(response) = ensure_scope_routing_ready(&state, &upstream_subject, &requested).await {
        return response;
    }

    item_response(
        StatusCode::OK,
        DefaultAccountInitializationResponse {
            locale,
            suppliers_total: supplier_init.total,
            suppliers_created: supplier_init.created,
            suppliers_updated: supplier_init.updated,
            suppliers_skipped: supplier_init.skipped,
            groups_created: i32::try_from(created_groups.len()).unwrap_or(i32::MAX),
            groups_skipped: i32::try_from(planned_group_count.saturating_sub(created_groups.len()))
                .unwrap_or(i32::MAX),
            accounts_created,
            accounts_skipped,
            items,
        },
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn vendor(code: &str, name: &str) -> AdminModelVendorItem {
        AdminModelVendorItem {
            id: 1,
            uuid: String::new(),
            tenant_id: 0,
            organization_id: 0,
            vendor_code: code.to_owned(),
            name: name.to_owned(),
            status: "active".to_owned(),
            color: String::new(),
            description: String::new(),
            supported_protocols: "[]".to_owned(),
            client_api_compatibility: "[]".to_owned(),
            model_count: 0,
            deleted_at: None,
        }
    }

    fn model(vendor_code: &str, model: &str, model_type: &str) -> AdminAiModelItem {
        AdminAiModelItem {
            id: 1,
            uuid: String::new(),
            tenant_id: 0,
            organization_id: 0,
            vendor_id: "1".to_owned(),
            vendor_code: vendor_code.to_owned(),
            vendor_name: vendor_code.to_owned(),
            catalog_key: model.to_owned(),
            model: model.to_owned(),
            display_name: model.to_owned(),
            name: model.to_owned(),
            model_type: model_type.to_owned(),
            family_code: None,
            color_token: None,
            docs_url: None,
            region_prices: Vec::new(),
            status: "active".to_owned(),
            calls: "0".to_owned(),
            description: None,
            modalities: Vec::new(),
            input_modalities: Vec::new(),
            output_modalities: Vec::new(),
            api_format: None,
            capability_intro: None,
            limitations: Vec::new(),
            supported_languages: Vec::new(),
            use_cases: Vec::new(),
            training_data_cutoff: None,
            context_tokens: None,
            max_output_tokens: None,
            supports_streaming: false,
            supports_tools: false,
            supports_json_schema: false,
            usage_scopes: Vec::new(),
            coding_visible: false,
            release_stage: None,
            shelf_state: None,
            routing_state: None,
            replacement_model: None,
            deleted_at: None,
        }
    }

    fn subject() -> AdminUpstreamSubject {
        AdminUpstreamSubject {
            tenant_id: 1,
            organization_id: 0,
            operator_id: 1,
            operator_type: 1,
        }
    }

    #[test]
    fn relay_group_plan_covers_every_requested_modality() {
        let vendors = vec![
            vendor("deepseek", "DeepSeek"),
            vendor("bytedance", "ByteDance"),
            vendor("elevenlabs", "ElevenLabs"),
        ];
        let models = vec![
            model("deepseek", "deepseek-chat", "Chat"),
            model("bytedance", "doubao-seedance", "Video"),
            model("elevenlabs", "eleven-image", "Image"),
            model("elevenlabs", "eleven-music", "Music"),
            model("elevenlabs", "eleven-voice", "Audio"),
            model("elevenlabs", "eleven-sfx", "SoundEffect"),
        ];
        let commands = build_relay_group_commands(
            &vendors,
            &models,
            &[],
            &HashSet::new(),
            &subject(),
            "zh-CN",
        );
        let codes: BTreeSet<&str> = commands
            .iter()
            .map(|command| command.group_code.as_str())
            .collect();
        for brand in ["antdigital", "birdcoder", "sdkwork"] {
            for shape in ["llm", "video", "image", "music", "audio", "sound-effect"] {
                let code = format!("relay.{brand}.{shape}.1x");
                assert!(codes.contains(code.as_str()), "missing {code}");
            }
        }
        for command in &commands {
            assert_eq!(command.sale_multiplier, "1.0");
            assert!(!command.supported_vendors.is_empty());
            assert!(!command.supported_models.is_empty());
        }
    }

    #[test]
    fn default_account_name_localizes_and_relay_codes_are_resolved() {
        assert_eq!(default_account_name("OpenAI", "zh-CN"), "OpenAI 默认账号");
        assert_eq!(default_account_name("OpenAI", "en-US"), "OpenAI Default");
        assert_eq!(
            relay_brand_for_account("sdkwork-global-default"),
            Some("sdkwork")
        );
        assert_eq!(
            relay_brand_for_account("birdcoder-cn-default"),
            Some("birdcoder")
        );
        assert_eq!(
            relay_brand_for_account("antdigital-default"),
            Some("antdigital")
        );
        assert_eq!(relay_brand_for_account("openai-default"), None);
    }

    fn supplier_item(
        id: i64,
        supplier_code: &str,
        supplier_name: &str,
        supplier_type: &str,
        default_vendor_code: Option<&str>,
    ) -> AdminUpstreamSupplierItem {
        AdminUpstreamSupplierItem {
            id,
            uuid: format!("supplier-{id}"),
            supplier_code: supplier_code.to_owned(),
            supplier_name: supplier_name.to_owned(),
            display_name: supplier_name.to_owned(),
            description: None,
            supplier_type: supplier_type.to_owned(),
            default_vendor_code: default_vendor_code.map(str::to_owned),
            supported_vendor_codes: default_vendor_code
                .map(|code| vec![code.to_owned()])
                .unwrap_or_default(),
            default_base_url: Some("https://example.test/v1".to_owned()),
            adapter_code: "openai".to_owned(),
            protocol_code: "openai_chat_completions".to_owned(),
            protocols: Vec::new(),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            website_url: None,
            docs_url: None,
            region_code: None,
            environment: 1,
            health_status: 0,
            sort_order: 0,
            status: 1,
            version: 0,
            updated_at: String::new(),
            balance_amount: None,
            balance_currency: None,
            balance_checked_at: None,
        }
    }

    fn group_item(
        id: i64,
        group_code: &str,
        group_type: &str,
        sale_multiplier: &str,
        supported_vendors: &[&str],
    ) -> AdminUpstreamAccountGroupItem {
        AdminUpstreamAccountGroupItem {
            id,
            uuid: format!("group-{id}"),
            group_code: group_code.to_owned(),
            group_name: group_code.to_owned(),
            group_name_i18n: None,
            description: None,
            group_type: group_type.to_owned(),
            routing_strategy: "least_cost".to_owned(),
            fallback_mode: "cross_supplier".to_owned(),
            priority: 100,
            sale_multiplier: sale_multiplier.to_owned(),
            environment: Some(1),
            supported_vendors: supported_vendors
                .iter()
                .map(|code| (*code).to_owned())
                .collect(),
            supported_models: Vec::new(),
            modalities: Vec::new(),
            tags: Vec::new(),
            model_blacklist: Vec::new(),
            model_whitelist: Vec::new(),
            billing_policy: None,
            billing_schedule: Default::default(),
            member_count: 0,
            is_default: false,
            status: 1,
            version: 0,
            updated_at: String::new(),
        }
    }

    #[test]
    fn existing_default_accounts_are_not_planned_twice() {
        let vendors = vec![vendor("openai", "OpenAI")];
        let supplier = supplier_item(7, "openai", "OpenAI", "official", Some("openai"));
        let mut existing = HashSet::new();
        existing.insert("openai-default".to_owned());
        let plans = build_default_account_plans(&vendors, &[supplier], &[], &existing, "en-US");
        assert_eq!(plans.len(), 1);
        assert!(plans[0].already_exists);
    }

    #[test]
    fn relay_group_plan_is_idempotent_when_groups_already_exist() {
        let vendors = vec![vendor("deepseek", "DeepSeek")];
        let models = vec![model("deepseek", "deepseek-chat", "Chat")];
        let existing = vec![group_item(
            1,
            "relay.sdkwork.llm.1x",
            "llm",
            "1.0",
            &["deepseek"],
        )];
        let commands = build_relay_group_commands(
            &vendors,
            &models,
            &existing,
            &HashSet::new(),
            &subject(),
            "en-US",
        );
        let codes: BTreeSet<&str> = commands
            .iter()
            .map(|command| command.group_code.as_str())
            .collect();
        assert!(!codes.contains("relay.sdkwork.llm.1x"));
        assert!(!codes
            .iter()
            .any(|code| code.starts_with("relay.sdkwork.llm.1x-")));
        assert!(!codes.contains("relay.sdkwork.video.1x"));
        assert!(codes.contains("relay.birdcoder.llm.1x"));
        assert!(codes.contains("relay.antdigital.llm.1x"));
        assert_eq!(commands.len(), 2);
    }

    #[test]
    fn disabled_or_repriced_relay_groups_are_replaced_for_default_accounts() {
        let vendors = vec![vendor("deepseek", "DeepSeek")];
        let models = vec![model("deepseek", "deepseek-chat", "Chat")];
        let mut disabled = group_item(31, "relay.sdkwork.llm.1x", "llm", "1.0", &["deepseek"]);
        disabled.status = 0;
        // An active operator group repriced above 1.0x must be preserved, not
        // mistaken for the default 1.0x relay group.
        let repriced = group_item(32, "relay.birdcoder.llm.1x", "llm", "1.2", &["deepseek"]);
        let commands = build_relay_group_commands(
            &vendors,
            &models,
            &[disabled.clone(), repriced.clone()],
            &HashSet::new(),
            &subject(),
            "en-US",
        );
        let codes: BTreeSet<&str> = commands
            .iter()
            .map(|command| command.group_code.as_str())
            .collect();
        assert!(codes.contains("relay.sdkwork.llm.1x-2"));
        assert!(codes.contains("relay.birdcoder.llm.1x-2"));
        assert!(codes.contains("relay.antdigital.llm.1x"));
        assert!(!codes.contains("relay.sdkwork.llm.1x"));
        assert!(!codes.contains("relay.birdcoder.llm.1x"));

        let replacement_sdkwork =
            group_item(41, "relay.sdkwork.llm.1x-2", "llm", "1.0", &["deepseek"]);
        let replacement_birdcoder =
            group_item(42, "relay.birdcoder.llm.1x-2", "llm", "1.0", &["deepseek"]);
        let suppliers = vec![
            supplier_item(1, "sdkwork-global", "SDKWork Relay (Global)", "relay", None),
            supplier_item(2, "birdcoder-cn", "BirdCoder Relay (China)", "relay", None),
        ];
        let plans = build_default_account_plans(
            &vendors,
            &suppliers,
            &[
                disabled,
                repriced,
                replacement_sdkwork,
                replacement_birdcoder,
            ],
            &HashSet::new(),
            "en-US",
        );
        let sdkwork = plans
            .iter()
            .find(|plan| plan.account_code == "sdkwork-global-default")
            .expect("sdkwork relay default plan");
        assert_eq!(sdkwork.group_codes, vec!["relay.sdkwork.llm.1x-2"]);
        let birdcoder = plans
            .iter()
            .find(|plan| plan.account_code == "birdcoder-cn-default")
            .expect("birdcoder relay default plan");
        assert_eq!(birdcoder.group_codes, vec!["relay.birdcoder.llm.1x-2"]);
    }

    #[test]
    fn relay_group_plan_separates_voice_and_sound_effect_and_localizes_names() {
        let vendors = vec![vendor("elevenlabs", "ElevenLabs")];
        let models = vec![
            model("elevenlabs", "eleven-voice", "Audio"),
            model("elevenlabs", "eleven-sfx", "SoundEffect"),
        ];
        let zh = build_relay_group_commands(
            &vendors,
            &models,
            &[],
            &HashSet::new(),
            &subject(),
            "zh-CN",
        );
        assert_eq!(zh.len(), 6);
        let voice = zh
            .iter()
            .find(|command| command.group_code == "relay.birdcoder.audio.1x")
            .expect("voice relay group must exist");
        let sfx = zh
            .iter()
            .find(|command| command.group_code == "relay.birdcoder.sound-effect.1x")
            .expect("sound-effect relay group must exist");
        assert_eq!(voice.group_type, "audio");
        assert_eq!(sfx.group_type, "audio");
        assert_eq!(voice.supported_models[0].models, vec!["eleven-voice"]);
        assert_eq!(sfx.supported_models[0].models, vec!["eleven-sfx"]);
        assert!(voice.group_name.contains("中转站"));
        assert!(voice.group_name.contains("声音"));
        assert!(sfx.group_name.contains("音效"));
        assert!(zh.iter().all(|command| command.tags == vec!["recommended"]));

        let en = build_relay_group_commands(
            &vendors,
            &models,
            &[],
            &HashSet::new(),
            &subject(),
            "en-US",
        );
        let voice_en = en
            .iter()
            .find(|command| command.group_code == "relay.birdcoder.audio.1x")
            .expect("voice relay group must exist");
        let sfx_en = en
            .iter()
            .find(|command| command.group_code == "relay.birdcoder.sound-effect.1x")
            .expect("sound-effect relay group must exist");
        assert!(voice_en.group_name.contains("Relay"));
        assert!(voice_en.group_name.contains("Voice"));
        assert!(sfx_en.group_name.contains("Sound Effects"));
    }

    #[test]
    fn default_account_plans_cover_official_vendors_and_relay_defaults() {
        let vendors = vec![
            vendor("openai", "OpenAI"),
            vendor("deepseek", "DeepSeek"),
            vendor("bytedance", "ByteDance"),
            vendor("alibaba", "Alibaba"),
        ];
        let suppliers = vec![
            supplier_item(1, "openai", "OpenAI", "official", Some("openai")),
            supplier_item(2, "deepseek", "DeepSeek", "official", Some("deepseek")),
            supplier_item(3, "bytedance", "ByteDance", "official", Some("bytedance")),
            supplier_item(4, "alibaba", "Alibaba", "official", Some("alibaba")),
            // Duplicate official supplier for the same vendor must not create a second plan.
            supplier_item(
                5,
                "openai-shadow",
                "OpenAI Shadow",
                "official",
                Some("openai"),
            ),
            supplier_item(6, "sdkwork-global", "SDKWork Relay (Global)", "relay", None),
            supplier_item(7, "birdcoder-cn", "BirdCoder Relay (China)", "relay", None),
            supplier_item(8, "antdigital", "AntDigital MaaS", "relay", None),
        ];
        let groups = vec![
            group_item(11, "official.openai.llm.1x", "llm", "1.0", &["openai"]),
            group_item(12, "official.openai.image.1x", "image", "1.0", &["openai"]),
            group_item(13, "official.deepseek.llm.1x", "llm", "1.0", &["deepseek"]),
            group_item(
                14,
                "official.bytedance.video.1x",
                "video",
                "1.0",
                &["bytedance"],
            ),
            group_item(15, "alibaba.late.1x", "llm", "1.2", &["alibaba"]),
            group_item(16, "default-group", "mixed", "1.0", &[]),
            group_item(21, "relay.sdkwork.llm.1x", "llm", "1.0", &["openai"]),
            group_item(22, "relay.sdkwork.audio.1x", "audio", "1.0", &["openai"]),
            group_item(23, "relay.birdcoder.llm.1x", "llm", "1.0", &["deepseek"]),
            group_item(
                24,
                "relay.birdcoder.video.1x",
                "video",
                "1.0",
                &["bytedance"],
            ),
            group_item(25, "relay.sdkwork.premium.1x", "llm", "1.2", &["openai"]),
            group_item(26, "relay.antdigital.llm.1x", "llm", "1.0", &["openai"]),
        ];
        let plans =
            build_default_account_plans(&vendors, &suppliers, &groups, &HashSet::new(), "zh-CN");
        assert_eq!(plans.len(), 7);

        let openai = plans
            .iter()
            .find(|plan| plan.account_code == "openai-default")
            .expect("official OpenAI default plan must exist");
        assert_eq!(openai.vendor_code, "openai");
        assert_eq!(openai.account_name, "OpenAI 默认账号");
        assert_eq!(
            openai.group_codes,
            vec!["official.openai.image.1x", "official.openai.llm.1x"]
        );
        assert_eq!(openai.group_ids, vec![12, 11]);
        assert!(!openai.already_exists);

        let alibaba = plans
            .iter()
            .find(|plan| plan.account_code == "alibaba-default")
            .expect("official Alibaba default plan must exist");
        assert!(alibaba.group_codes.is_empty());

        let sdkwork = plans
            .iter()
            .find(|plan| plan.account_code == "sdkwork-global-default")
            .expect("sdkwork relay default plan must exist");
        assert_eq!(sdkwork.vendor_code, "sdkwork-global");
        assert_eq!(sdkwork.account_name, "SDKWork Relay (Global) 默认账号");
        assert_eq!(
            sdkwork.group_codes,
            vec!["relay.sdkwork.audio.1x", "relay.sdkwork.llm.1x"]
        );
        assert_eq!(sdkwork.group_ids, vec![22, 21]);

        let birdcoder = plans
            .iter()
            .find(|plan| plan.account_code == "birdcoder-cn-default")
            .expect("birdcoder relay default plan must exist");
        assert_eq!(
            birdcoder.group_codes,
            vec!["relay.birdcoder.llm.1x", "relay.birdcoder.video.1x"]
        );

        let antdigital = plans
            .iter()
            .find(|plan| plan.account_code == "antdigital-default")
            .expect("antdigital relay default plan must exist");
        assert_eq!(antdigital.vendor_code, "antdigital");
        assert_eq!(antdigital.group_codes, vec!["relay.antdigital.llm.1x"]);
        assert_eq!(antdigital.group_ids, vec![26]);
    }

    #[test]
    fn aliased_surface_suppliers_bind_catalog_vendor_groups() {
        let vendors = vec![vendor("google", "Google"), vendor("kuaishou", "Kuaishou")];
        let suppliers = vec![
            supplier_item(1, "gemini", "Gemini", "official", Some("gemini")),
            supplier_item(2, "kling", "Kling", "official", Some("kling")),
        ];
        let groups = vec![
            group_item(11, "official.google.llm.1x", "llm", "1.0", &["google"]),
            group_item(12, "official.google.image.1x", "image", "1.0", &["google"]),
            group_item(
                13,
                "official.kuaishou.video.1x",
                "video",
                "1.0",
                &["kuaishou"],
            ),
        ];
        let plans =
            build_default_account_plans(&vendors, &suppliers, &groups, &HashSet::new(), "zh-CN");
        let gemini = plans
            .iter()
            .find(|plan| plan.account_code == "gemini-default")
            .expect("gemini default plan");
        assert_eq!(gemini.account_name, "Gemini 默认账号");
        assert_eq!(
            gemini.group_codes,
            vec!["official.google.image.1x", "official.google.llm.1x"]
        );
        let kling = plans
            .iter()
            .find(|plan| plan.account_code == "kling-default")
            .expect("kling default plan");
        assert_eq!(kling.group_codes, vec!["official.kuaishou.video.1x"]);
    }

    #[test]
    fn default_account_plans_mark_existing_and_skip_absent_relay_suppliers() {
        let vendors = vec![vendor("deepseek", "DeepSeek")];
        let suppliers = vec![supplier_item(
            1,
            "deepseek",
            "DeepSeek",
            "official",
            Some("deepseek"),
        )];
        let mut existing = HashSet::new();
        existing.insert("deepseek-default".to_owned());
        let plans = build_default_account_plans(&vendors, &suppliers, &[], &existing, "en-US");
        assert_eq!(plans.len(), 1);
        assert_eq!(plans[0].account_code, "deepseek-default");
        assert!(plans[0].already_exists);
        // None of the relay suppliers exist in this scope, so no relay plan is emitted.
        assert!(plans
            .iter()
            .all(|plan| plan.supplier.supplier_type == "official"));
    }

    #[test]
    fn configured_relay_suppliers_match_bundled_initialization_seeds() {
        let seeds = sdkwork_cloudrouter_router_service::infrastructure::sql::ai_routing_seed::default_supplier_initialization_seeds();
        let seeded: BTreeSet<String> = seeds.into_iter().map(|seed| seed.supplier_code).collect();
        for (supplier_code, _, _) in DEFAULT_RELAY_SUPPLIERS {
            assert!(
                seeded.contains(supplier_code),
                "default relay supplier `{supplier_code}` must be bundled by supplier initialization"
            );
        }
        // Every bundled relay that declares a default account must receive one
        // from the one-click initialization; listing them in two places drifted
        // once already (the bundled AntDigital relay was skipped).
        let seeded_accounts: BTreeSet<String> =
            sdkwork_cloudrouter_router_service::infrastructure::sql::ai_routing_seed::default_relay_default_account_supplier_codes()
                .into_iter()
                .map(str::to_owned)
                .collect();
        let configured: BTreeSet<String> = DEFAULT_RELAY_SUPPLIERS
            .iter()
            .map(|(supplier_code, _, _)| (*supplier_code).to_owned())
            .collect();
        assert_eq!(
            configured, seeded_accounts,
            "one-click relay default accounts must cover exactly the bundled relay default-account seeds"
        );
    }

    #[test]
    fn disabled_official_group_does_not_satisfy_the_initialization_plan() {
        let vendors = vec![vendor("openai", "OpenAI")];
        let models = vec![model("openai", "gpt-4o", "Chat")];
        let mut disabled = group_item(11, "official.openai.llm.1x", "llm", "1.0", &["openai"]);
        disabled.status = 0;
        let (planned, skipped) = build_official_group_plan(
            &vendors,
            &models,
            &[disabled],
            &HashSet::new(),
            &subject(),
            "en-US",
        );
        assert!(skipped.is_empty());
        assert_eq!(planned.len(), 1);
        assert_eq!(planned[0].command.group_code, "official.openai.llm.1x-2");
    }

    #[test]
    fn official_plan_reports_the_actual_matching_group_code_when_skipped() {
        let vendors = vec![vendor("openai", "OpenAI")];
        let models = vec![model("openai", "gpt-4o", "Chat")];
        let existing = group_item(21, "official.openai.llm.1x-2", "llm", "1.0", &["openai"]);
        let (planned, skipped) = build_official_group_plan(
            &vendors,
            &models,
            &[existing],
            &HashSet::new(),
            &subject(),
            "en-US",
        );
        assert!(planned.is_empty());
        assert_eq!(1, skipped.len());
        assert_eq!("official.openai.llm.1x-2", skipped[0].group_code);
    }

    #[test]
    fn soft_deleted_group_codes_are_avoided_by_initialization_planning() {
        let vendors = vec![vendor("openai", "OpenAI"), vendor("deepseek", "DeepSeek")];
        let models = vec![
            model("openai", "gpt-4o", "Chat"),
            model("deepseek", "deepseek-chat", "Chat"),
        ];
        let mut occupied = HashSet::new();
        occupied.insert("official.openai.llm.1x".to_owned());
        occupied.insert("relay.antdigital.llm.1x".to_owned());
        let (official, skipped) =
            build_official_group_plan(&vendors, &models, &[], &occupied, &subject(), "en-US");
        assert!(skipped.is_empty());
        assert!(official
            .iter()
            .any(|item| item.command.group_code == "official.openai.llm.1x-2"));
        assert!(official
            .iter()
            .any(|item| item.command.group_code == "official.deepseek.llm.1x"));

        let relay =
            build_relay_group_commands(&vendors, &models, &[], &occupied, &subject(), "en-US");
        let relay_codes: BTreeSet<&str> = relay
            .iter()
            .map(|command| command.group_code.as_str())
            .collect();
        assert!(!relay_codes.contains("relay.antdigital.llm.1x"));
        assert!(relay_codes.contains("relay.antdigital.llm.1x-2"));
        assert!(relay_codes.contains("relay.sdkwork.llm.1x"));
    }

    #[test]
    fn disabled_suppliers_are_skipped_by_default_account_planning() {
        let vendors = vec![vendor("openai", "OpenAI")];
        let mut official = supplier_item(1, "openai", "OpenAI", "official", Some("openai"));
        official.status = 0;
        let mut relay = supplier_item(2, "sdkwork-global", "SDKWork Relay (Global)", "relay", None);
        relay.status = 0;
        let plans = build_default_account_plans(
            &vendors,
            &[official, relay],
            &[],
            &HashSet::new(),
            "en-US",
        );
        assert!(plans.is_empty());
    }

    #[test]
    fn disabled_groups_are_not_bound_to_default_accounts() {
        let vendors = vec![vendor("openai", "OpenAI")];
        let official = supplier_item(1, "openai", "OpenAI", "official", Some("openai"));
        let relay = supplier_item(2, "sdkwork-global", "SDKWork Relay (Global)", "relay", None);
        let mut official_group =
            group_item(11, "official.openai.llm.1x", "llm", "1.0", &["openai"]);
        official_group.status = 0;
        let mut relay_group = group_item(21, "relay.sdkwork.llm.1x", "llm", "1.0", &["openai"]);
        relay_group.status = 0;
        let plans = build_default_account_plans(
            &vendors,
            &[official, relay],
            &[official_group, relay_group],
            &HashSet::new(),
            "en-US",
        );
        assert_eq!(2, plans.len());
        assert!(plans.iter().all(|plan| plan.group_ids.is_empty()));
    }

    #[test]
    fn default_account_command_builds_keyless_one_point_zero_configuration() {
        let vendors = vec![vendor("openai", "OpenAI")];
        let suppliers = vec![supplier_item(
            1,
            "openai",
            "OpenAI",
            "official",
            Some("openai"),
        )];
        let groups = vec![
            group_item(11, "official.openai.llm.1x", "llm", "1.0", &["openai"]),
            group_item(12, "official.openai.image.1x", "image", "1.0", &["openai"]),
        ];
        let plans =
            build_default_account_plans(&vendors, &suppliers, &groups, &HashSet::new(), "zh-CN");
        let plan = plans
            .iter()
            .find(|plan| plan.account_code == "openai-default")
            .expect("OpenAI default plan must exist");
        let command = default_account_command(subject(), plan, "2026-12-25T00:00:00Z".to_owned());

        assert_eq!(command.subject, subject());
        assert!(command.account_id.is_none());
        assert!(command.expected_version.is_none());
        assert_eq!(command.supplier_id, 1);
        assert_eq!(command.account_code, "openai-default");
        assert_eq!(command.account_name, "OpenAI 默认账号");
        assert_eq!(command.account_type, "standard");
        assert_eq!(command.auth_method_code, "api_key");
        assert_eq!(
            command.default_base_url.as_deref(),
            Some("https://example.test/v1")
        );
        assert_eq!(command.contract_cost_multiplier, "1");
        assert_eq!(command.status, 1);
        assert_eq!(command.billing_mode, "prepay");
        assert_eq!(command.mock_enabled, Some(false));
        assert_eq!(command.environment, Some(1));
        assert!(command.api_key.is_none());
        assert!(command.protocols.is_empty());
        assert_eq!(command.requested_at, "2026-12-25T00:00:00Z");
        let memberships = command.memberships.expect("memberships must be present");
        assert_eq!(
            memberships
                .iter()
                .map(|membership| membership.group_id)
                .collect::<Vec<_>>(),
            vec![12, 11]
        );
        for membership in memberships {
            assert!(membership.enabled);
            assert_eq!(membership.priority, 100);
            assert_eq!(membership.routing_weight, 100);
            assert!(membership.supported_models.is_empty());
        }
    }

    #[test]
    fn default_account_item_projects_created_and_skipped_status() {
        let plan = DefaultAccountPlan {
            vendor_code: "sdkwork-global".to_owned(),
            vendor_name: "SDKWork Relay (Global)".to_owned(),
            supplier: supplier_item(6, "sdkwork-global", "SDKWork Relay (Global)", "relay", None),
            account_code: "sdkwork-global-default".to_owned(),
            account_name: "SDKWork Relay (Global) 默认账号".to_owned(),
            group_codes: vec![
                "relay.sdkwork.audio.1x".to_owned(),
                "relay.sdkwork.llm.1x".to_owned(),
            ],
            group_ids: vec![22, 21],
            already_exists: false,
        };
        let created = default_account_item(plan, "created");
        assert_eq!(created.vendor_code, "sdkwork-global");
        assert_eq!(created.vendor_name, "SDKWork Relay (Global)");
        assert_eq!(created.supplier_code, "sdkwork-global");
        assert_eq!(created.supplier_type, "relay");
        assert_eq!(created.account_code, "sdkwork-global-default");
        assert_eq!(created.account_name, "SDKWork Relay (Global) 默认账号");
        assert_eq!(
            created.group_codes,
            vec!["relay.sdkwork.audio.1x", "relay.sdkwork.llm.1x"]
        );
        assert_eq!(created.status, "created");

        let plan = DefaultAccountPlan {
            vendor_code: "openai".to_owned(),
            vendor_name: "OpenAI".to_owned(),
            supplier: supplier_item(1, "openai", "OpenAI", "official", Some("openai")),
            account_code: "openai-default".to_owned(),
            account_name: "OpenAI Default".to_owned(),
            group_codes: Vec::new(),
            group_ids: Vec::new(),
            already_exists: true,
        };
        assert_eq!(default_account_item(plan, "skipped").status, "skipped");
    }

    #[test]
    fn default_mixed_group_is_planned_only_when_the_scope_has_no_default() {
        let command = build_default_mixed_group_command(
            &[],
            &HashSet::new(),
            &subject(),
            "en-US",
            "2026-12-28T00:00:00Z".to_owned(),
        )
        .expect("a fresh scope needs a mixed default");
        assert_eq!("default-group", command.group_code);
        assert_eq!("mixed", command.group_type);
        assert!(command.is_default);
        assert!(command.supported_vendors.is_empty());
        assert!(command.supported_models.is_empty());

        let mut declared = group_item(11, "custom-default", "mixed", "1.0", &[]);
        declared.is_default = true;
        assert!(build_default_mixed_group_command(
            &[declared],
            &HashSet::new(),
            &subject(),
            "en-US",
            "2026-12-28T00:00:00Z".to_owned(),
        )
        .is_none());

        let mut occupied = HashSet::new();
        occupied.insert("default-group".to_owned());
        let command = build_default_mixed_group_command(
            &[],
            &occupied,
            &subject(),
            "en-US",
            "2026-12-28T00:00:00Z".to_owned(),
        )
        .expect("collision still needs a default selector target");
        assert_eq!("default-group-2", command.group_code);
        assert!(command.is_default);
    }

    #[test]
    fn initialized_groups_receive_their_canonical_resource_grants() {
        let official = group_item(11, "official.google.llm.1x", "llm", "1.0", &["google"]);
        assert_eq!(
            vec!["official.gemini.full"],
            group_resource_group_codes(&official)
        );
        let relay = group_item(21, "relay.birdcoder.llm.1x", "llm", "1.0", &["deepseek"]);
        let relay_codes = group_resource_group_codes(&relay);
        assert!(relay_codes.contains(&"api.claude.code"));
        assert!(relay_codes.contains(&"relay.global.visual_generation"));
        let mut default_group = group_item(31, "default-group", "mixed", "1.0", &[]);
        default_group.is_default = true;
        let default_codes = group_resource_group_codes(&default_group);
        assert!(default_codes.contains(&"official.openai.full"));
        assert!(default_codes.contains(&"api.anthropic.messages"));
    }

    #[test]
    fn initialized_suppliers_map_aliases_and_relays_to_resource_groups() {
        assert_eq!(
            vec!["official.gemini.full"],
            default_supplier_resource_group_codes("official", "google", Some("google"))
        );
        assert_eq!(
            vec!["api.openai_compatible.all"],
            default_supplier_resource_group_codes(
                "official",
                "openai_compatible",
                Some("openai_compatible")
            )
        );
        let relay_codes = default_supplier_resource_group_codes("relay", "sdkwork-global", None);
        assert!(relay_codes.contains(&"api.openai_compatible.all"));
        assert!(relay_codes.contains(&"relay.cn.visual_generation"));
    }
}
