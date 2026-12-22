from typing import Any, Dict, List, Optional
from ..http_client import HttpClient
from ..models import KlingMotionControlRequest, KlingVideoGenerationTask

def _append_query_string(path: str, raw_query_string: str) -> str:
    query = raw_query_string.lstrip('?')
    if not query:
        return path
    separator = '&' if '?' in path else '?'
    return f"{path}{separator}{query}"






class VideosKlingApi:
    """videos_kling API client."""

    def __init__(self, client: HttpClient):
        self._client = client

    def create_kling_2(self, body: KlingMotionControlRequest) -> KlingVideoGenerationTask:
        """Kling create motion control video"""
        return self._client.post(f"/motion-control/kling-2.6", json=body)
