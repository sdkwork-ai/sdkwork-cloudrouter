from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class ByteDanceTtsErrorEnvelope:
    """Error body defined by the ByteDance OpenSpeech TTS API."""
    code: Optional[int] = None
    message: Optional[str] = None
    reqid: Optional[str] = None
