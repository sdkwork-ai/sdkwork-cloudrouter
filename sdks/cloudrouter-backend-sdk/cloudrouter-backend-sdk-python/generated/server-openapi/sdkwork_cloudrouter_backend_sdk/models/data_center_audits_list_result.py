from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .data_center_audit_page import DataCenterAuditPage


@dataclass
class DataCenterAuditsListResult:
    """Data center audits list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
