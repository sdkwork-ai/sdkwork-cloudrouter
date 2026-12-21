from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any


@dataclass
class ProblemDetail:
    """Problem detail schema exposed by Cloud Router."""
    code: int
    detail: str
    status: int
    title: str
    trace_id: str
    i18n_key: Optional[str] = None
