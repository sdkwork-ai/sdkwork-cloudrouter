from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class OpenAiModelGroup:
    """OpenAI-compatible open ai model group schema exposed by Cloud Router."""
    code: str
    default_for_model: bool
    id: str
    name: str
    sale_multiplier: Optional[str] = None
