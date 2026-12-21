from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .open_ai_function_definition import OpenAiFunctionDefinition
    from .open_ai_json_schema import OpenAiJsonSchema


@dataclass
class OpenAiTool:
    """OpenAI-compatible open ai tool schema exposed by Cloud Router."""
    type: str
    description: Optional[str] = None
    function: Optional[OpenAiFunctionDefinition] = None
    name: Optional[str] = None
    parameters: Optional[OpenAiJsonSchema] = None
    strict: Optional[bool] = None
