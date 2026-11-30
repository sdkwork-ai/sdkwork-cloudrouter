from typing import Any, Dict, List, Optional
from ..http_client import HttpClient
from ..models import MemoriesListResult, SpacesListResult

def _append_query_string(path: str, raw_query_string: str) -> str:
    query = raw_query_string.lstrip('?')
    if not query:
        return path
    separator = '&' if '?' in path else '?'
    return f"{path}{separator}{query}"





class MemoryApi:
    """memory memories API client."""

    def __init__(self, client: HttpClient):
        self._client = client
        self.spaces = MemorySpacesApi(client)


    def list_memories(self) -> MemoriesListResult:
        """List memory records"""
        return self._client.get(f"/backend/v3/api/memory/memories")

class MemorySpacesApi:
    """memory memories.spaces API client."""

    def __init__(self, client: HttpClient):
        self._client = client


    def list(self) -> SpacesListResult:
        """List memory categories"""
        return self._client.get(f"/backend/v3/api/memory/spaces")
