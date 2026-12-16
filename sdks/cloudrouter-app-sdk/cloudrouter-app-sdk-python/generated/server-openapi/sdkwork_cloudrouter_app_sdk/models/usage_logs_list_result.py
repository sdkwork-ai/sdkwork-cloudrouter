from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .usage_logs_response import UsageLogsResponse


@dataclass
class UsageLogsListResult:
    """Usage logs list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
