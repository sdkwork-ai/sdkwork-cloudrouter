from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpdateUpstreamAccountGroupTagRequest:
    """Update upstream account group tag request schema exposed by Cloud Router."""
    color_token: Optional[str] = None
    label_i18n: Optional[Dict[str, str]] = None
    sort_order: Optional[int] = None
    status: Optional[int] = None
    tag_code: Optional[str] = None
