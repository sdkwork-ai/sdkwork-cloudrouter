from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any, Literal


@dataclass
class AnthropicErrorEnvelope:
    """Error envelope returned by the Anthropic Messages API."""
    error: Dict[str, str]
    request_id: str
    type: Literal['error']
