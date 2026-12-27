from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class InitializeOfficialUpstreamAccountGroupsRequest:
    """Initialize official upstream account groups request schema exposed by Cloud Router."""
    dry_run: Optional[bool] = None
    locale: Optional[str] = None
