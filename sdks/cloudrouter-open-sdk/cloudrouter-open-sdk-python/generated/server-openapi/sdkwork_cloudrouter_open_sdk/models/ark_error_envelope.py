from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class ArkErrorEnvelope:
    """Error envelope defined by the Volcengine Ark Runtime API."""
    error: Dict[str, str]
