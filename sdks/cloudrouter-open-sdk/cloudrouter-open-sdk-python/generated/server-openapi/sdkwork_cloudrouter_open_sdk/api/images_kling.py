from typing import Any, Dict, List, Optional
from ..http_client import HttpClient
from ..models import KlingImageGenerationRequest, KlingImageGenerationTask

def _append_query_string(path: str, raw_query_string: str) -> str:
    query = raw_query_string.lstrip('?')
    if not query:
        return path
    separator = '&' if '?' in path else '?'
    return f"{path}{separator}{query}"






class ImagesKlingApi:
    """images_kling API client."""

    def __init__(self, client: HttpClient):
        self._client = client

    def create_v1_images_generation(self, body: KlingImageGenerationRequest) -> KlingImageGenerationTask:
        """Kling image generation"""
        return self._client.post(f"/kling/v1/images/generations", json=body)
