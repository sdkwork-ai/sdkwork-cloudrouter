//! Read-side boundary for the `sdkwork-models` model catalog.
//!
//! Account-group configuration asks this module for active catalog models and
//! applies only CloudRouter's group-type policy. It must not reinterpret
//! `ai_resource.resource_type` values, which are an internal catalog projection
//! owned by sdkwork-models.

use sdkwork_models_contract_service::{
    AdminAiModelItem, AdminModelSubject, DomainResult, ListAdminAiModelsQuery,
};

use super::shared::UpstreamModelStore;

const CATALOG_PAGE_SIZE: i64 = ListAdminAiModelsQuery::MAX_LIMIT;

/// Loads every active model in the catalog domain for the selected vendors.
/// An empty vendor list means all vendors. Pagination is exhausted because a
/// single page is a transport limit, not the catalog scope.
pub(super) async fn load_active_models(
    model_store: &UpstreamModelStore,
    subject: AdminModelSubject,
    vendor_codes: &[String],
) -> DomainResult<Vec<AdminAiModelItem>> {
    let mut models = Vec::new();
    let mut offset = 0_i64;
    loop {
        let page = model_store
            .list_models(ListAdminAiModelsQuery {
                subject: subject.clone(),
                vendor_id: None,
                vendor_codes: vendor_codes.to_vec(),
                q: None,
                model_types: None,
                type_label: None,
                status: Some("active".to_owned()),
                release_stages: Vec::new(),
                shelf_state: None,
                routing_state: None,
                modalities: Vec::new(),
                page_size: Some(CATALOG_PAGE_SIZE),
                offset: Some(offset),
            })
            .await?;
        let fetched = page.items.len() as i64;
        models.extend(page.items);
        offset += fetched;
        if fetched == 0 || offset >= page.total_count {
            break;
        }
    }
    Ok(models)
}

/// Normalizes the canonical sdkwork-models admin type labels into the model
/// kind vocabulary used by CloudRouter group selection.
pub(super) fn normalized_model_kind(value: &str) -> &'static str {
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

/// Group-type eligibility policy. Unknown model kinds are kept so incomplete
/// catalog metadata never silently hides a model.
pub(super) fn group_type_accepts_model_kind(group_type: &str, model_kind: &str) -> bool {
    if model_kind == "other" {
        return true;
    }
    match group_type.trim().to_ascii_lowercase().as_str() {
        "llm" => matches!(model_kind, "chat" | "embedding"),
        "image" => model_kind == "image",
        "video" => model_kind == "video",
        "audio" => matches!(model_kind, "audio" | "sound-effect"),
        "music" => model_kind == "music",
        // `mixed`, `other`, and future group types stay unconstrained.
        _ => true,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn catalog_type_labels_are_normalized_to_model_kinds() {
        assert_eq!(normalized_model_kind("Chat"), "chat");
        assert_eq!(normalized_model_kind("Embedding"), "embedding");
        assert_eq!(normalized_model_kind("SoundEffect"), "sound-effect");
        assert_eq!(normalized_model_kind("sfx"), "sound-effect");
        assert_eq!(normalized_model_kind("unexpected"), "other");
    }

    #[test]
    fn llm_groups_accept_chat_and_embedding_models_only() {
        assert!(group_type_accepts_model_kind("llm", "chat"));
        assert!(group_type_accepts_model_kind("llm", "embedding"));
        assert!(!group_type_accepts_model_kind("llm", "image"));
        assert!(!group_type_accepts_model_kind("llm", "video"));
    }

    #[test]
    fn audio_groups_include_sound_effect_models() {
        assert!(group_type_accepts_model_kind("audio", "audio"));
        assert!(group_type_accepts_model_kind("audio", "sound-effect"));
        assert!(!group_type_accepts_model_kind("audio", "music"));
    }

    #[test]
    fn mixed_groups_accept_every_classified_model_kind() {
        for model_kind in [
            "chat",
            "image",
            "video",
            "audio",
            "music",
            "sound-effect",
            "embedding",
        ] {
            assert!(
                group_type_accepts_model_kind("mixed", model_kind),
                "{model_kind} must survive a mixed group"
            );
        }
    }

    #[test]
    fn unknown_group_types_and_unclassified_models_do_not_narrow() {
        assert!(group_type_accepts_model_kind("other", "image"));
        assert!(group_type_accepts_model_kind("future-group", "chat"));
        assert!(group_type_accepts_model_kind("image", "other"));
        assert!(group_type_accepts_model_kind("llm", "other"));
    }
}
