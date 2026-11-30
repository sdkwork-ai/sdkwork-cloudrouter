from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_service_node_item import AdminServiceNodeItem


@dataclass
class ServiceNodesStatusUpdateResult:
    """Service nodes status update result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
