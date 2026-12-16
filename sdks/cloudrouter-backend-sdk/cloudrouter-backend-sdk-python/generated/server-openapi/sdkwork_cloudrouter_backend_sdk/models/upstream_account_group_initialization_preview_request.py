from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamAccountGroupInitializationPreviewRequest:
    """Upstream account group initialization preview request schema exposed by Cloud Router."""
    vendor_codes: List[str]
    existing_models: Optional[List[Dict[str, Any]]] = None
    group_type: Optional[str] = None
