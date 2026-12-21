from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class ElevenLabsVoiceAddRequest:
    """ElevenLabs instant voice cloning request (`POST /v1/voices/add`); the vendor accepts a multipart/form-data body."""
    files: List[bytes]
    name: str
    description: Optional[str] = None
    labels: Optional[Dict[str, str]] = None
    remove_background_noise: Optional[bool] = None
