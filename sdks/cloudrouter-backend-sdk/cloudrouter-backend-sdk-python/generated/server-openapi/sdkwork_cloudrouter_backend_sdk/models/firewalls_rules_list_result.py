from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .firewall_rule_page import FirewallRulePage


@dataclass
class FirewallsRulesListResult:
    """Firewalls rules list result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
