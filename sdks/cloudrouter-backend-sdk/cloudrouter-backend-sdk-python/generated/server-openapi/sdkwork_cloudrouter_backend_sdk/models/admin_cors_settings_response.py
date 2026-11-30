from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class AdminCorsSettingsResponse:
    """Platform CORS policy document and its layered effective view."""
    cache_ttl_seconds: int
    defaults: Dict[str, Any]
    deployment: Dict[str, Any]
    effective: Dict[str, Any]
    environment: str
    environment_options: List[str]
    origins: List[Dict[str, Any]]
    production_like: bool
    version: str
    applied_at: Optional[str] = None
    environment_override: Optional[Dict[str, Any]] = None
