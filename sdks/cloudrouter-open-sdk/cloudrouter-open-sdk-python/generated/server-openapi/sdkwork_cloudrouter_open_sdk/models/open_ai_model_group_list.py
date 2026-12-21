from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .open_ai_model_group import OpenAiModelGroup


@dataclass
class OpenAiModelGroupList:
    """OpenAI-compatible open ai model group list schema exposed by Cloud Router."""
    data: List[OpenAiModelGroup]
    object: str
