from __future__ import annotations
from dataclasses import dataclass
from typing import TYPE_CHECKING, Optional, List, Dict, Any

if TYPE_CHECKING:
    from .media_resource import MediaResource


@dataclass
class RuntimeArtifactItem:
    """Runtime artifact item schema exposed by Cloud Router."""
    artifact_type: str
    content_text: Optional[str]
    created_at: str
    id: str
    invocation_id: str
    mime_type: Optional[str]
    name: Optional[str]
    resource: MediaResource
    sha256: Optional[str]
    size_bytes: Optional[str]
    storage_key: Optional[str]
