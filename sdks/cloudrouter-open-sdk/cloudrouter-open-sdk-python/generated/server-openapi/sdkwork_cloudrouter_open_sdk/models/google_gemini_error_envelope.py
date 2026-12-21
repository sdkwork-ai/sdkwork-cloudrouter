from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class GoogleGeminiErrorEnvelope:
    """Error envelope returned by the Google Gemini API."""
    error: Dict[str, str]
