from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .official_upstream_account_group_plan_item import OfficialUpstreamAccountGroupPlanItem


@dataclass
class OfficialUpstreamAccountGroupsInitialization:
    """Official upstream account groups initialization schema exposed by Cloud Router."""
    created: List[OfficialUpstreamAccountGroupPlanItem]
    created_count: int
    dry_run: bool
    locale: str
    planned: List[OfficialUpstreamAccountGroupPlanItem]
    skipped: List[OfficialUpstreamAccountGroupPlanItem]
