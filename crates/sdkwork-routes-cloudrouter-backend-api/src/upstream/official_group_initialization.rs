//! Backend-owned initialization of official 1.0x account groups.
//!
//! The plan is derived from the sdkwork-models catalog (vendors + models) and
//! the caller's existing account groups. The browser only receives the plan
//! and asks the backend to apply it; no catalog, modality or conflict logic
//! lives in a client, so every consumer app gets the same idempotent result.

use std::collections::{BTreeMap, BTreeSet, HashSet};

use axum::extract::rejection::JsonRejection;
use axum::extract::State;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use sdkwork_cloudrouter_router_service::api::admin_sql_subject::RequiredAdminSqlScopedSubject;
use sdkwork_cloudrouter_router_service::ports::{
    AdminUpstreamAccountGroupItem, AdminUpstreamListQuery, AdminUpstreamModelListEntry,
    SaveAdminUpstreamAccountGroupCommand,
};
use sdkwork_models_contract_service::{
    AdminAiModelItem, AdminModelSubject, ListAdminAiModelsQuery, ListAdminModelVendorsQuery,
};
use sdkwork_utils_rust::SdkWorkResultCode;
use serde::{Deserialize, Serialize};

use super::shared::{
    decode_json, domain_error, item_response, problem, requested_at, subject, UpstreamState,
};

struct OfficialGroupShape {
    group_type: &'static str,
    modalities: &'static [&'static str],
    model_kinds: &'static [&'static str],
}

const OFFICIAL_GROUP_SHAPES: [OfficialGroupShape; 6] = [
    OfficialGroupShape {
        group_type: "llm",
        modalities: &["text"],
        model_kinds: &["chat"],
    },
    OfficialGroupShape {
        group_type: "image",
        modalities: &["image"],
        model_kinds: &["image"],
    },
    OfficialGroupShape {
        group_type: "video",
        modalities: &["video"],
        model_kinds: &["video"],
    },
    OfficialGroupShape {
        group_type: "audio",
        modalities: &["audio"],
        model_kinds: &["audio", "sound-effect"],
    },
    OfficialGroupShape {
        group_type: "music",
        modalities: &["music"],
        model_kinds: &["music"],
    },
    OfficialGroupShape {
        group_type: "other",
        modalities: &["text"],
        model_kinds: &["embedding"],
    },
];

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct InitializeOfficialAccountGroupsRequest {
    dry_run: Option<bool>,
    locale: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct OfficialGroupPlanItem {
    group_code: String,
    group_name: String,
    vendor_code: String,
    vendor_name: String,
    group_type: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct OfficialGroupInitializationResponse {
    dry_run: bool,
    locale: String,
    planned: Vec<OfficialGroupPlanItem>,
    skipped: Vec<OfficialGroupPlanItem>,
    created: Vec<OfficialGroupPlanItem>,
    created_count: i32,
}

struct PlannedOfficialGroup {
    summary: OfficialGroupPlanItem,
    command: SaveAdminUpstreamAccountGroupCommand,
}

fn normalized_vendor_code(value: &str) -> String {
    value.trim().to_ascii_lowercase()
}

fn normalized_model_kind(value: &str) -> &'static str {
    let normalized = value.trim().to_ascii_lowercase().replace(['-', '_'], "");
    match normalized.as_str() {
        "chat" | "moderation" => "chat",
        "image" => "image",
        "audio" => "audio",
        "music" => "music",
        "soundeffect" | "sfx" => "sound-effect",
        "embedding" | "rerank" => "embedding",
        "video" => "video",
        _ => "other",
    }
}

fn uses_chinese_locale(locale: &str) -> bool {
    locale.trim().to_ascii_lowercase().starts_with("zh")
}

fn modality_label(locale: &str, group_type: &str) -> &'static str {
    if uses_chinese_locale(locale) {
        match group_type {
            "llm" => "LLM",
            "image" => "图片",
            "video" => "视频",
            "audio" => "音频",
            "music" => "音乐",
            "other" => "向量嵌入",
            _ => "其他",
        }
    } else {
        match group_type {
            "llm" => "LLM",
            "image" => "Image",
            "video" => "Video",
            "audio" => "Audio",
            "music" => "Music",
            "other" => "Embedding",
            _ => "Other",
        }
    }
}

fn official_group_name(locale: &str, vendor_name: &str, group_type: &str) -> String {
    let label = modality_label(locale, group_type);
    if uses_chinese_locale(locale) {
        format!("{vendor_name}官方{label}1.0倍率分组")
    } else {
        format!("{vendor_name} Official {label} 1.0x Group")
    }
}

fn official_group_description(locale: &str, group_type: &str) -> String {
    let label = modality_label(locale, group_type);
    if uses_chinese_locale(locale) {
        format!("依据 sdkwork-models 厂商目录初始化的官方 {label} 1.0 倍率分组。")
    } else {
        format!("Official {label} 1.0x group initialized from the sdkwork-models vendor catalog.")
    }
}

fn sale_multiplier_is_one(value: &str) -> bool {
    value
        .trim()
        .parse::<f64>()
        .is_ok_and(|multiplier| (multiplier - 1.0).abs() < 1e-9)
}

fn group_satisfies_official_plan(
    group: &AdminUpstreamAccountGroupItem,
    vendor_code: &str,
    group_type: &str,
) -> bool {
    let vendor = vendor_code.trim().to_ascii_lowercase();
    let declares_vendor = group
        .supported_vendors
        .iter()
        .chain(group.supported_models.iter().map(|entry| &entry.vendor_code))
        .chain(group.model_whitelist.iter().map(|entry| &entry.vendor_code))
        .any(|code| code.trim().to_ascii_lowercase() == vendor);
    group.group_type.trim().eq_ignore_ascii_case(group_type)
        && declares_vendor
        && sale_multiplier_is_one(&group.sale_multiplier)
}

fn model_store_unavailable() -> Response {
    problem(
        SdkWorkResultCode::UnprocessableEntity,
        "the model catalog is not available for group initialization",
    )
    .into_response()
}

async fn list_existing_groups(
    state: &UpstreamState,
    subject: &sdkwork_cloudrouter_router_service::ports::AdminUpstreamSubject,
) -> Result<Vec<AdminUpstreamAccountGroupItem>, Response> {
    let mut existing = Vec::new();
    let mut page = 1_i64;
    loop {
        let result = state
            .store
            .list_account_groups(AdminUpstreamListQuery {
                subject: subject.clone(),
                q: None,
                vendor_code: None,
                supplier_type: None,
                page,
                page_size: 200,
                offset: (page - 1).saturating_mul(200),
            })
            .await
            .map_err(domain_error)?;
        let fetched = result.items.len();
        existing.extend(result.items);
        if fetched == 0
            || i64::try_from(existing.len()).unwrap_or(i64::MAX) >= result.total
            || page >= 100
        {
            break;
        }
        page += 1;
    }
    Ok(existing)
}

fn build_official_group_plan(
    vendors: &[sdkwork_models_contract_service::AdminModelVendorItem],
    models: &[AdminAiModelItem],
    existing_groups: &[AdminUpstreamAccountGroupItem],
    subject: &sdkwork_cloudrouter_router_service::ports::AdminUpstreamSubject,
    locale: &str,
) -> (Vec<PlannedOfficialGroup>, Vec<OfficialGroupPlanItem>) {
    let mut vendor_names: BTreeMap<String, String> = BTreeMap::new();
    for vendor in vendors {
        let code = normalized_vendor_code(&vendor.vendor_code);
        let name = vendor.name.trim();
        if !code.is_empty() && !name.is_empty() {
            vendor_names.insert(code, name.to_owned());
        }
    }
    let mut models_by_vendor: BTreeMap<String, Vec<(String, &'static str)>> = BTreeMap::new();
    for model in models {
        let code = normalized_vendor_code(&model.vendor_code);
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
    let mut used_codes: HashSet<String> = existing_groups
        .iter()
        .map(|group| group.group_code.trim().to_ascii_lowercase())
        .collect();
    let mut planned = Vec::new();
    let mut skipped = Vec::new();
    let requested_at = requested_at();
    for (vendor_code, vendor_name) in vendor_names {
        let vendor_models = models_by_vendor
            .get(&vendor_code)
            .map(Vec::as_slice)
            .unwrap_or(&[]);
        for shape in &OFFICIAL_GROUP_SHAPES {
            let mut model_names: Vec<String> = Vec::new();
            let mut seen: BTreeSet<String> = BTreeSet::new();
            for (model_name, kind) in vendor_models {
                if !shape.model_kinds.contains(kind) {
                    continue;
                }
                let key = model_name.to_ascii_lowercase();
                if seen.insert(key) {
                    model_names.push(model_name.clone());
                }
            }
            if model_names.is_empty() {
                continue;
            }
            let group_name = official_group_name(locale, &vendor_name, shape.group_type);
            if existing_groups.iter().any(|group| {
                group_satisfies_official_plan(group, &vendor_code, shape.group_type)
            }) {
                skipped.push(OfficialGroupPlanItem {
                    group_code: format!("official.{vendor_code}.{}.1x", shape.group_type),
                    group_name,
                    vendor_code: vendor_code.clone(),
                    vendor_name: vendor_name.clone(),
                    group_type: shape.group_type.to_owned(),
                });
                continue;
            }
            let base_code = format!("official.{vendor_code}.{}.1x", shape.group_type);
            let mut group_code = base_code.clone();
            let mut suffix = 2;
            while !used_codes.insert(group_code.clone()) {
                group_code = format!("{base_code}-{suffix}");
                suffix += 1;
            }
            let model_entry = AdminUpstreamModelListEntry {
                vendor_code: vendor_code.clone(),
                models: model_names,
            };
            let summary = OfficialGroupPlanItem {
                group_code: group_code.clone(),
                group_name: group_name.clone(),
                vendor_code: vendor_code.clone(),
                vendor_name: vendor_name.clone(),
                group_type: shape.group_type.to_owned(),
            };
            let command = SaveAdminUpstreamAccountGroupCommand {
                subject: subject.clone(),
                account_group_id: None,
                expected_version: None,
                uuid: sdkwork_utils_rust::uuid(),
                group_code,
                group_name,
                description: Some(official_group_description(locale, shape.group_type)),
                group_type: shape.group_type.to_owned(),
                routing_strategy: "least_cost".to_owned(),
                fallback_mode: "cross_supplier".to_owned(),
                priority: 100,
                sale_multiplier: "1.0".to_owned(),
                environment: Some(1),
                supported_vendors: vec![vendor_code.clone()],
                supported_models: vec![model_entry.clone()],
                modalities: shape
                    .modalities
                    .iter()
                    .map(|value| (*value).to_owned())
                    .collect(),
                tags: vec!["official".to_owned()],
                model_blacklist: Vec::new(),
                model_whitelist: vec![model_entry],
                billing_policy: None,
                billing_schedule: Default::default(),
                is_default: false,
                status: 1,
                requested_at: requested_at.clone(),
            };
            planned.push(PlannedOfficialGroup { summary, command });
        }
    }
    (planned, skipped)
}

pub(super) async fn initialize_official_account_groups(
    State(state): State<UpstreamState>,
    RequiredAdminSqlScopedSubject(scoped): RequiredAdminSqlScopedSubject,
    payload: Result<Json<InitializeOfficialAccountGroupsRequest>, JsonRejection>,
) -> Response {
    let request = match decode_json(payload) {
        Ok(request) => request,
        Err(response) => return response.into_response(),
    };
    let Some(model_store) = state.model_store.clone() else {
        return model_store_unavailable();
    };
    let upstream_subject = subject(scoped);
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
                "failed to load the model vendor catalog for group initialization",
            )
            .into_response();
        }
    };
    let mut models = Vec::new();
    let mut offset = 0_i64;
    loop {
        let page = match model_store
            .list_models(ListAdminAiModelsQuery {
                subject: model_subject.clone(),
                vendor_id: None,
                vendor_codes: Vec::new(),
                q: None,
                model_types: None,
                type_label: None,
                status: None,
                release_stages: Vec::new(),
                shelf_state: None,
                routing_state: None,
                modalities: Vec::new(),
                page_size: Some(200),
                offset: Some(offset),
            })
            .await
        {
            Ok(page) => page,
            Err(_) => {
                return problem(
                    SdkWorkResultCode::InternalError,
                    "failed to load the model catalog for group initialization",
                )
                .into_response();
            }
        };
        let fetched = page.items.len() as i64;
        models.extend(page.items);
        offset += fetched;
        if fetched == 0 || offset >= page.total_count {
            break;
        }
    }
    let existing_groups = match list_existing_groups(&state, &upstream_subject).await {
        Ok(groups) => groups,
        Err(response) => return response,
    };
    let locale = request.locale.unwrap_or_else(|| "en-US".to_owned());
    let dry_run = request.dry_run.unwrap_or(false);
    let (planned, skipped) = build_official_group_plan(
        &vendors,
        &models,
        &existing_groups,
        &upstream_subject,
        &locale,
    );
    let mut created: Vec<OfficialGroupPlanItem> = Vec::new();
    if !dry_run && !planned.is_empty() {
        let commands: Vec<SaveAdminUpstreamAccountGroupCommand> = planned
            .iter()
            .map(|item| item.command.clone())
            .collect();
        let created_items = match state.store.initialize_official_account_groups(commands).await {
            Ok(items) => items,
            Err(error) => return domain_error(error),
        };
        let created_codes: HashSet<String> = created_items
            .into_iter()
            .map(|item| item.group_code)
            .collect();
        created = planned
            .iter()
            .filter(|item| created_codes.contains(&item.summary.group_code))
            .map(|item| item.summary.clone())
            .collect();
    }
    let planned_summaries: Vec<OfficialGroupPlanItem> =
        planned.into_iter().map(|item| item.summary).collect();
    item_response(
        StatusCode::OK,
        OfficialGroupInitializationResponse {
            dry_run,
            locale,
            planned: planned_summaries,
            skipped,
            created_count: i32::try_from(created.len()).unwrap_or(i32::MAX),
            created,
        },
    )
}
