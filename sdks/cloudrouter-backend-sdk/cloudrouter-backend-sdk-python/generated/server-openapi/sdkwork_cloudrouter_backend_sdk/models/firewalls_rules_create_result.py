from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .firewall_rule_item import FirewallRuleItem


@dataclass
class FirewallsRulesCreateResult:
    """Firewalls rules create result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
