from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class CreateUpstreamAccountGroupTagRequest:
    """Create upstream account group tag request schema exposed by Cloud Router."""
    label_i18n: Dict[str, str]
    tag_code: str
    color_token: Optional[str] = None
    sort_order: Optional[int] = None
    status: Optional[int] = None
