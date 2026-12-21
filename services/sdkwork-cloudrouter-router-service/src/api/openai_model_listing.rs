//! Shared `/v1/models` listing rules for every open-api composition.
//!
//! The open-api list is catalog-wide: every vendor published by
//! `sdkwork-models` is visible to an authenticated caller regardless of which
//! account group the caller's key is bound to. The list is narrowed by two
//! independent dimensions:
//!
//! * the requested **channel** (default `llm`): video, image, audio, music,
//!   sound-effect and embedding models are only returned when the caller asks
//!   for that channel, so a chat model picker is not flooded with media
//!   models; and
//! * the tenant's admin-authored front-end configuration (when present): only
//!   models the operator marked visible in the channel are returned.
//!
//! Both the concrete `openai_models_router` (relay/test fixtures) and the
//! production invocation pipeline (`/v1/models` synthetic response) call this
//! module so they can never disagree about what a channel contains.

use std::collections::BTreeSet;

use sdkwork_models_catalog_service::domain::AiModel;

use crate::api::openai_contract::{OpenAiModelListResponse, OpenAiModelResponse};
use crate::ports::PricingCatalog;

/// Query parameter that selects a product channel on `GET /v1/models`.
pub const OPENAI_MODELS_CHANNEL_QUERY_PARAM: &str = "channel";

/// A model surface selectable through `GET /v1/models?channel=...`.
///
/// The wire values match the `channelCode` values of the admin model front-end
/// configuration, so an operator enables a surface once and the open-api uses
/// the same vocabulary.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum OpenAiModelChannel {
    Llm,
    Image,
    Video,
    Audio,
    Music,
    SoundEffect,
    Embedding,
}

impl OpenAiModelChannel {
    /// The channel returned when the request omits `channel`.
    pub const DEFAULT: Self = Self::Llm;

    pub const ALL: [Self; 7] = [
        Self::Llm,
        Self::Image,
        Self::Video,
        Self::Audio,
        Self::Music,
        Self::SoundEffect,
        Self::Embedding,
    ];

    /// Stable wire value (also the admin front-end `channelCode`).
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Llm => "llm",
            Self::Image => "image",
            Self::Video => "video",
            Self::Audio => "audio",
            Self::Music => "music",
            Self::SoundEffect => "sound_effect",
            Self::Embedding => "embedding",
        }
    }

    /// Parses a wire value (case-insensitive, surrounding whitespace ignored).
    pub fn parse(value: &str) -> Option<Self> {
        let normalized = value.trim().to_ascii_lowercase().replace('-', "_");
        match normalized.as_str() {
            "llm" => Some(Self::Llm),
            "image" | "images" => Some(Self::Image),
            "video" | "videos" => Some(Self::Video),
            "audio" => Some(Self::Audio),
            "music" => Some(Self::Music),
            "sound_effect" | "sound_effects" | "sfx" => Some(Self::SoundEffect),
            "embedding" | "embeddings" => Some(Self::Embedding),
            _ => None,
        }
    }
}

/// Parses the `channel` query parameter of `GET /v1/models`.
///
/// Unknown values are rejected instead of silently falling back to the default
/// channel: a caller who asked for `channel=video` must never receive the LLM
/// list because of a typo.
pub fn parse_openai_models_channel(query: Option<&str>) -> Result<OpenAiModelChannel, String> {
    let Some(query) = query else {
        return Ok(OpenAiModelChannel::DEFAULT);
    };
    let mut requested = None;
    for (key, value) in url::form_urlencoded::parse(query.as_bytes()) {
        if key != OPENAI_MODELS_CHANNEL_QUERY_PARAM {
            continue;
        }
        let channel = OpenAiModelChannel::parse(&value).ok_or_else(|| {
            format!(
                "unsupported {} value `{}`; expected one of: {}",
                OPENAI_MODELS_CHANNEL_QUERY_PARAM,
                value.trim(),
                OpenAiModelChannel::ALL
                    .iter()
                    .map(|channel| channel.as_str())
                    .collect::<Vec<_>>()
                    .join(", ")
            )
        })?;
        requested = Some(channel);
    }
    Ok(requested.unwrap_or(OpenAiModelChannel::DEFAULT))
}

fn normalized_capabilities(model: &AiModel) -> Vec<String> {
    model
        .capabilities
        .iter()
        .map(|value| value.trim().to_ascii_lowercase().replace('-', "_"))
        .collect()
}

fn modalities_contain(values: &[String], expected: &[&str]) -> bool {
    values
        .iter()
        .any(|value| expected.contains(&value.trim().to_ascii_lowercase().as_str()))
}

/// Catalog classification used when the tenant has no admin-authored
/// front-end configuration for the requested channel.
///
/// A model belongs to the LLM channel when it can chat; otherwise it belongs
/// to every media/embedding channel its capabilities or output modalities
/// declare. Models with no recognized capability stay in the LLM channel so
/// incomplete catalog metadata never hides them.
pub fn model_matches_channel(model: &AiModel, channel: OpenAiModelChannel) -> bool {
    let capabilities = normalized_capabilities(model);
    let has = |expected: &str| capabilities.iter().any(|value| value == expected);
    let has_any = |expected: &[&str]| capabilities.iter().any(|value| expected.contains(&value.as_str()));

    let output = &model.output_modalities;
    let input = &model.input_modalities;
    let image = has("image")
        || has("image_generation")
        || has("image_editing")
        || modalities_contain(output, &["image"]);
    let video =
        has("video") || has("video_generation") || modalities_contain(output, &["video"]);
    let audio = has_any(&[
        "audio",
        "audio_input",
        "audio_output",
        "speech_to_text",
        "text_to_speech",
        "transcription",
    ]) || modalities_contain(output, &["audio"])
        || modalities_contain(input, &["audio"]);
    let music =
        has_any(&["music", "music_generation"]) || modalities_contain(output, &["music"]);
    let sound_effect = has_any(&["sfx", "sound_effect", "sound_effect_generation"]);
    let embedding = has_any(&["embedding", "rerank"]);
    let chat = has("chat") || has("responses") || has("completion") || has("completions");

    match channel {
        OpenAiModelChannel::Image => image,
        OpenAiModelChannel::Video => video,
        OpenAiModelChannel::Audio => audio,
        OpenAiModelChannel::Music => music,
        OpenAiModelChannel::SoundEffect => sound_effect,
        OpenAiModelChannel::Embedding => embedding,
        OpenAiModelChannel::Llm => {
            chat || !(image || video || audio || music || sound_effect || embedding)
        }
    }
}

/// Builds the OpenAI-compatible model object for one catalog model.
pub fn openai_model_response<C>(catalog: &C, model: &AiModel) -> OpenAiModelResponse
where
    C: PricingCatalog + ?Sized,
{
    let vendor = catalog.find_vendor(&model.vendor_code);
    let owned_by = vendor
        .as_ref()
        .map(|vendor| vendor.vendor.code().to_owned())
        .unwrap_or_else(|| model.vendor_code.clone());
    // OpenAI Model 对象的扩展字段：目录声明的展示名与 vendor 展示名，供
    // 模型选择器等消费方（如 Birdcoder 导入）直接展示，无需再拼装。
    // `OpenAiModel` 契约把它们声明为可选属性，`additionalProperties` 仍允许
    // 其他厂商扩展字段。
    let mut extra = serde_json::Map::new();
    extra.insert(
        "displayName".to_owned(),
        serde_json::Value::String(model.display_name.clone()),
    );
    if let Some(vendor) = vendor {
        extra.insert(
            "vendorDisplayName".to_owned(),
            serde_json::Value::String(vendor.display_name.clone()),
        );
    }
    OpenAiModelResponse {
        id: model.model.clone(),
        object: "model".to_owned(),
        created: 0,
        owned_by,
        extra,
    }
}

/// Builds the catalog-wide `GET /v1/models` response.
///
/// The channel classification is always applied. When the caller supplies the
/// admin-enabled catalog keys (read from `ai_model.status` by the exposure
/// cache), only keys in that set are returned; a model the admin disabled is
/// therefore hidden from every channel.
pub fn list_openai_models<C>(
    catalog: &C,
    channel: OpenAiModelChannel,
    enabled_catalog_keys: Option<&BTreeSet<String>>,
) -> OpenAiModelListResponse
where
    C: PricingCatalog + ?Sized,
{
    let mut data = Vec::new();
    catalog.visit_models(None, &mut |model| {
        let included = model_matches_channel(model, channel)
            && enabled_catalog_keys
                .map(|keys| keys.contains(&model.catalog_key))
                .unwrap_or(true);
        if included {
            data.push(openai_model_response(catalog, model));
        }
        true
    });
    OpenAiModelListResponse {
        object: "list".to_owned(),
        data,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::domain::{ModelVendor, ModelVendorDefinition};
    use crate::infrastructure::InMemoryPricingCatalog;

    fn catalog() -> InMemoryPricingCatalog {
        let mut catalog = InMemoryPricingCatalog::default();
        for (code, vendor) in [
            ("openai", ModelVendor::OpenAi),
            ("bytedance", ModelVendor::ByteDance),
            ("mureka", ModelVendor::Mureka),
        ] {
            catalog.add_vendor(ModelVendorDefinition::new(code, vendor, code));
        }
        catalog.add_model(AiModel::new(
            "gpt-4o-mini",
            "GPT-4o mini",
            "openai",
            vec!["chat", "tools"],
        ));
        catalog.add_model(AiModel::new(
            "text-embedding-3-small",
            "Text embedding 3 small",
            "openai",
            vec!["embedding"],
        ));
        catalog.add_model(AiModel::new(
            "doubao-seedream",
            "Seedream",
            "bytedance",
            vec!["image"],
        ));
        catalog.add_model(AiModel::new(
            "doubao-seedance",
            "Seedance",
            "bytedance",
            vec!["video"],
        ));
        catalog.add_model(AiModel::new(
            "gpt-4o-mini-tts",
            "GPT-4o mini TTS",
            "openai",
            vec!["audio", "text_to_speech"],
        ));
        catalog.add_model(AiModel::new(
            "mureka-o2",
            "Mureka O2",
            "mureka",
            vec!["music"],
        ));
        catalog
    }

    #[test]
    fn default_channel_is_llm_and_excludes_media_models() {
        let catalog = catalog();
        let list = list_openai_models(&catalog, OpenAiModelChannel::DEFAULT, None);
        let ids: Vec<&str> = list.data.iter().map(|m| m.id.as_str()).collect();
        assert_eq!(vec!["gpt-4o-mini"], ids);
    }

    #[test]
    fn media_channels_are_selected_explicitly_and_cover_all_vendors() {
        let catalog = catalog();
        for (channel, expected) in [
            (OpenAiModelChannel::Image, "doubao-seedream"),
            (OpenAiModelChannel::Video, "doubao-seedance"),
            (OpenAiModelChannel::Audio, "gpt-4o-mini-tts"),
            (OpenAiModelChannel::Music, "mureka-o2"),
            (OpenAiModelChannel::Embedding, "text-embedding-3-small"),
        ] {
            let list = list_openai_models(&catalog, channel, None);
            let ids: Vec<&str> = list.data.iter().map(|m| m.id.as_str()).collect();
            assert_eq!(vec![expected], ids, "channel {}", channel.as_str());
        }
    }

    #[test]
    fn admin_enabled_keys_intersect_with_channel_classification() {
        let catalog = catalog();
        // The admin enabled the chat model and the video model. The LLM channel
        // returns only the enabled chat model; the video model is still
        // reachable through its own channel.
        let keys: BTreeSet<String> = [
            "openai/gpt-4o-mini".to_owned(),
            "bytedance/doubao-seedance".to_owned(),
        ]
        .into_iter()
        .collect();
        let list = list_openai_models(&catalog, OpenAiModelChannel::Llm, Some(&keys));
        assert_eq!(1, list.data.len());
        assert_eq!("gpt-4o-mini", list.data[0].id);

        let video = list_openai_models(&catalog, OpenAiModelChannel::Video, Some(&keys));
        assert_eq!(1, video.data.len());
        assert_eq!("doubao-seedance", video.data[0].id);
    }

    #[test]
    fn channel_query_parses_and_rejects_unknown_values() {
        assert_eq!(
            Ok(OpenAiModelChannel::Llm),
            parse_openai_models_channel(None)
        );
        assert_eq!(
            Ok(OpenAiModelChannel::Video),
            parse_openai_models_channel(Some("channel=video"))
        );
        assert_eq!(
            Ok(OpenAiModelChannel::Music),
            parse_openai_models_channel(Some("foo=1&channel=music"))
        );
        assert!(parse_openai_models_channel(Some("channel=does_not_exist")).is_err());
    }
}
