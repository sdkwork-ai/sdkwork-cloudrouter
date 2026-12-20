//! Cloud Router voice-list catalog projection.
//!
//! `GET /v1/audio/voices` is the OpenAI-compatible voice management surface.
//! Cloud Router extends its `OpenAiVoice` items with metadata from the models
//! voice catalog so one query can drive speech vendor/model/voice selection in
//! clients without hard-coded vendor tables. The catalog already distinguishes
//! `static` built-ins from `vendor_api` libraries and `cloned` voices; those
//! markers remain visible in `metadata` so the caller can require a concrete
//! vendor voice id for a vendor-managed library instead of selecting its
//! `_catalog_dynamic` placeholder.

use serde_json::{json, Map, Value};

use crate::infrastructure::sql::model_catalog_import::load_runtime_model_catalog;

fn optional_string(value: Option<&str>) -> String {
    value.map(str::trim).unwrap_or_default().to_owned()
}

/// Build the OpenAI-compatible voice-list body from the bundled models catalog.
///
/// Every voice gets its `catalogKey`, canonical `vendorCode` and wire
/// `voiceId`, plus the models that bind it and the models for which it is the
/// default voice (`model_voice_binding.is_default`). A `vendor_api` library
/// placeholder stays visible with `selectable=false` and its bound models so
/// provider/model pickers can still derive the provider's available models.
pub fn voice_catalog_list_response() -> Result<Value, String> {
    let catalog = load_runtime_model_catalog().map_err(|error| error.to_string())?;
    let voices = sdkwork_models::list_voices(
        &catalog,
        sdkwork_models::VoiceFilter::default(),
    );
    let mut data = Vec::with_capacity(voices.len());
    for voice in voices {
        let mut bound_models = Vec::new();
        let mut default_models = Vec::new();
        for vendor in &catalog.vendors {
            for binding_file in &vendor.model_voice_bindings {
                let matching: Vec<&sdkwork_models::ModelVoiceBinding> = binding_file
                    .bindings
                    .iter()
                    .filter(|binding| binding.voice_key == voice.catalog_key)
                    .collect();
                if matching.is_empty() {
                    continue;
                }
                bound_models.push(binding_file.catalog_key.clone());
                if matching.iter().any(|binding| binding.is_default) {
                    default_models.push(binding_file.catalog_key.clone());
                }
            }
        }
        bound_models.sort();
        bound_models.dedup();
        default_models.sort();
        default_models.dedup();
        let dynamic_library = voice.voice_id == "_catalog_dynamic"
            || voice.provisioning_mode.eq_ignore_ascii_case("vendor_api");
        let mut metadata = Map::new();
        for (key, value) in [
            ("catalogKey", voice.catalog_key.as_str()),
            ("vendorCode", voice.vendor_code.as_str()),
            ("voiceId", voice.voice_id.as_str()),
            ("displayName", voice.display_name.as_str()),
            ("primaryLocale", voice.primary_locale.as_str()),
            ("gender", voice.gender.as_str()),
            ("voiceKind", voice.voice_kind.as_str()),
            ("provisioningMode", voice.provisioning_mode.as_str()),
            ("wireParameter", voice.wire_parameter.as_str()),
            ("lifecycle", voice.lifecycle.as_str()),
            ("releaseStage", voice.release_stage.as_str()),
            ("shelfState", voice.shelf_state.as_str()),
            ("routingState", voice.routing_state.as_str()),
        ] {
            metadata.insert(key.to_owned(), Value::String(optional_string(Some(value))));
        }
        for (key, value) in [
            ("previewAudioUrl", voice.preview_audio_url.as_deref()),
            ("vendorListEndpoint", voice.vendor_list_endpoint.as_deref()),
            ("description", voice.description.as_deref()),
            (
                "vendorVoiceNamespace",
                voice.vendor_voice_namespace.as_deref(),
            ),
        ] {
            if let Some(value) = value.map(str::trim).filter(|value| !value.is_empty()) {
                metadata.insert(key.to_owned(), Value::String(value.to_owned()));
            }
        }
        metadata.insert(
            "supportedLocales".to_owned(),
            Value::String(voice.supported_locales.join(",")),
        );
        metadata.insert("styles".to_owned(), Value::String(voice.styles.join(",")));
        metadata.insert("roles".to_owned(), Value::String(voice.roles.join(",")));
        metadata.insert(
            "boundModels".to_owned(),
            Value::String(bound_models.join(",")),
        );
        metadata.insert(
            "defaultForModels".to_owned(),
            Value::String(default_models.join(",")),
        );
        metadata.insert(
            "dynamicLibrary".to_owned(),
            Value::String(dynamic_library.to_string()),
        );
        metadata.insert(
            "selectable".to_owned(),
            Value::String((!dynamic_library).to_string()),
        );
        data.push(json!({
            "id": voice.catalog_key,
            "object": "voice",
            "name": voice.display_name,
            "description": voice.description,
            "metadata": metadata,
            "status": voice.lifecycle,
        }));
    }
    let first_id = data
        .first()
        .and_then(|entry| entry.get("id"))
        .cloned()
        .unwrap_or(Value::Null);
    let last_id = data
        .last()
        .and_then(|entry| entry.get("id"))
        .cloned()
        .unwrap_or(Value::Null);
    Ok(json!({
        "object": "list",
        "data": data,
        "first_id": first_id,
        "last_id": last_id,
        "has_more": false,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn catalog_projection_keeps_vendor_voice_and_binding_metadata() {
        let response = voice_catalog_list_response().expect("bundled voice catalog loads");
        let data = response["data"].as_array().expect("data is an array");
        assert_eq!(response["object"], "list");
        let alloy = data
            .iter()
            .find(|entry| entry["metadata"]["catalogKey"] == "openai/alloy")
            .expect("openai/alloy is in the bundled voice catalog");
        assert_eq!(alloy["metadata"]["vendorCode"], "openai");
        assert_eq!(alloy["metadata"]["voiceId"], "alloy");
        assert_eq!(alloy["metadata"]["voiceKind"], "builtin");
        assert_eq!(alloy["metadata"]["provisioningMode"], "static");
        assert_eq!(alloy["metadata"]["selectable"], "true");
        assert!(alloy["metadata"]["boundModels"]
            .as_str()
            .is_some_and(|value| value.contains("openai/gpt-4o-mini-tts")));
        assert!(alloy["metadata"]["defaultForModels"]
            .as_str()
            .is_some_and(|value| value.contains("openai/gpt-4o-mini-tts")));
        if let Some(dynamic) = data.iter().find(|entry| {
            entry["metadata"]["provisioningMode"] == "vendor_api"
        }) {
            assert_eq!(dynamic["metadata"]["selectable"], "false");
            assert_eq!(dynamic["metadata"]["dynamicLibrary"], "true");
        }
    }
}
