from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamAccountGroupTagsCreateResult:
    """Upstream account group tags create result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
