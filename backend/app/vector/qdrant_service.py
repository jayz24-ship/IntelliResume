from qdrant_client import QdrantClient
from qdrant_client.models import Distance, VectorParams, PointStruct
from app.config.settings import settings
import numpy as np
import uuid
import os

qdrant_url = os.getenv("QDRANT_URL", "http://localhost:6333")
api_key = os.getenv("QDRANT_API_KEY", None)

class QdrantService:
    def __init__(self):
        try:
            self.client = QdrantClient(url=qdrant_url, api_key=api_key)
            self.collection_name = "intelliresume_vectors"
            self._ensure_collection_exists()
        except Exception:
            self.client = None

    def _ensure_collection_exists(self):
        if not self.client: return
        collections = self.client.get_collections().collections
        if not any(c.name == self.collection_name for c in collections):
            self.client.create_collection(
                collection_name=self.collection_name,
                vectors_config=VectorParams(size=384, distance=Distance.COSINE),
            )

    def insert_embedding(self, entity_id: str, text: str, vector: np.ndarray, entity_type: str):
        if not self.client: return
        self.client.upsert(
            collection_name=self.collection_name,
            points=[
                PointStruct(
                    id=str(uuid.uuid4()),
                    vector=vector.tolist(),
                    payload={"entity_id": entity_id, "type": entity_type, "text": text}
                )
            ]
        )

    def search_similar(self, vector: np.ndarray, entity_type: str, limit: int = 5):
        if not self.client: return []
        results = self.client.search(
            collection_name=self.collection_name,
            query_vector=vector.tolist(),
            query_filter={
                "must": [{"key": "type", "match": {"value": entity_type}}]
            },
            limit=limit
        )
        return results

qdrant_db = QdrantService()
