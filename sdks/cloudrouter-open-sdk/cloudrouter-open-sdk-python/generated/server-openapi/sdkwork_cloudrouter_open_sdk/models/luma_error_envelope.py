from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class LumaErrorEnvelope:
    """Error response defined by the Luma Dream Machine API."""
    detail: str
