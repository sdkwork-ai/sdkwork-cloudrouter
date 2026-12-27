from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .official_upstream_account_groups_initialization import OfficialUpstreamAccountGroupsInitialization


@dataclass
class InitializeOfficialUpstreamAccountGroupsResponse:
    """Initialize official upstream account groups response schema exposed by Cloud Router."""
    item: OfficialUpstreamAccountGroupsInitialization
