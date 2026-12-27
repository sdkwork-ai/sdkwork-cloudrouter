from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .initialize_default_upstream_accounts_response import InitializeDefaultUpstreamAccountsResponse


@dataclass
class UpstreamAccountsInitializeDefaultsResult:
    """Upstream accounts initialize defaults result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
