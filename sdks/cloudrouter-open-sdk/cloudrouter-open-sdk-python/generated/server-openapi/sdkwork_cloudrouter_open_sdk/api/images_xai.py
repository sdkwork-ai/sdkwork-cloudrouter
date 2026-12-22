from typing import Any, Dict, List, Optional
from ..http_client import HttpClient
from ..models import XaiImageEditRequest, XaiImageGenerationRequest, XaiImageGenerationResponse

def _append_query_string(path: str, raw_query_string: str) -> str:
    query = raw_query_string.lstrip('?')
    if not query:
        return path
    separator = '&' if '?' in path else '?'
    return f"{path}{separator}{query}"






class ImagesXaiApi:
    """images_xai API client."""

    def __init__(self, client: HttpClient):
        self._client = client

    def create_v1_images_edit(self, body: XaiImageEditRequest) -> XaiImageGenerationResponse:
        """xAI Grok Imagine image edit"""
        return self._client.post(f"/xai/v1/images/edits", json=body)

    def create_v1_images_generation(self, body: XaiImageGenerationRequest) -> XaiImageGenerationResponse:
        """xAI Grok Imagine image generation"""
        return self._client.post(f"/xai/v1/images/generations", json=body)
