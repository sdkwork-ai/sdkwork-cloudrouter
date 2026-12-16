from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class UpstreamAccountGroupTagsUpdateResult:
    """Upstream account group tags update result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
