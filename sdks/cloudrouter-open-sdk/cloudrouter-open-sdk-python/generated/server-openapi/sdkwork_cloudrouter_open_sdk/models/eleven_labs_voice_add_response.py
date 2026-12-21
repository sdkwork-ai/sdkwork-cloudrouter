from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class ElevenLabsVoiceAddResponse:
    """ElevenLabs instant voice cloning response."""
    voice_id: str
    requires_verification: Optional[bool] = None
