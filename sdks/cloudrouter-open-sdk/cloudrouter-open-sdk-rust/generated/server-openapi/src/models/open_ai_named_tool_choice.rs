use serde::{Deserialize, Serialize};

use crate::models::{OpenAiNamedToolChoiceFunction};

/// OpenAI-compatible open ai named tool choice schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OpenAiNamedToolChoice {
    /// Function field on the open ai named tool choice, using the open ai named tool choice function module.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub function: Option<OpenAiNamedToolChoiceFunction>,

    /// Flat tool name used by Responses API tool_choice objects.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,

    /// Tool type selected by name, including built-in or vendor extension tools.
    pub r#type: String,
}
