use serde::{Deserialize, Serialize};

use crate::models::{OpenAiFunctionDefinition, OpenAiJsonSchema};

/// OpenAI-compatible open ai tool schema exposed by Cloud Router.
#[derive(Serialize, Deserialize, Debug, Clone, Default)]
pub struct OpenAiTool {
    /// Flat function description used by Responses API function tools.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,

    /// Function field on the open ai tool, using the open ai function definition module.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub function: Option<OpenAiFunctionDefinition>,

    /// Flat function name used by Responses API function tools.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub name: Option<String>,

    /// Parameters field on the open ai tool, using the open ai json schema module.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub parameters: Option<OpenAiJsonSchema>,

    /// Whether strict JSON Schema adherence is requested.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub strict: Option<bool>,

    /// Tool type. Known values include function, custom, web_search, file_search, local_shell, mcp, code_interpreter, and image_generation; vendor extension types are forwarded verbatim.
    pub r#type: String,
}
