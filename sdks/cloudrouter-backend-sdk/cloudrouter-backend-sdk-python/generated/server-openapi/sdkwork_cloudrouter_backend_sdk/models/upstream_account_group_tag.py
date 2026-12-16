from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamAccountGroupTag:
    """Upstream account group tag schema exposed by Cloud Router."""
    color_token: str
    id: str
    label_i18n: str
    sort_order: int
    status: int
    system: bool
    tag_code: str
    updated_at: str
    uuid: str
    version: str
