from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .admin_registry_registration import AdminRegistryRegistration


@dataclass
class ServiceRegistryInstancesRenewUpdateResult:
    """Service registry instances renew update result schema exposed by Cloud Router."""
    code: int
    data: Any
    trace_id: str
