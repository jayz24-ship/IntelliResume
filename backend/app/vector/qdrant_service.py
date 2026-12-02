from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple
import os
import uuid
import numpy as np
from qdrant_client import QdrantClient
from qdrant_client.models import (
    Distance,
    FieldCondition,
    Filter,
    MatchValue,
    PayloadSchemaType,
    PointStruct,
    VectorParams,
)
from app.config.settings import settings

qdrant_url = settings.QDRANT_URL or os.getenv("QDRANT_URL", "http://localhost:6333")
api_key = settings.QDRANT_API_KEY or os.getenv("QDRANT_API_KEY", None)


class QdrantService:
    """Qdrant vector store wrapper managing `job_embeddings` and legacy `intelliresume_vectors`."""

    def __init__(self):
        self.collection_name = "intelliresume_vectors"
        self.job_collection = "job_embeddings"
        try:
            self.client: Optional[QdrantClient] = QdrantClient(url=qdrant_url, api_key=api_key)
            self._ensure_collection_exists()
            self._ensure_job_collection_exists()
        except Exception:
            self.client = None

    def _ensure_collection_exists(self):
        if not self.client:
            return
        collections = self.client.get_collections().collections
        if not any(c.name == self.collection_name for c in collections):
            self.client.create_collection(
                collection_name=self.collection_name,
                vectors_config=VectorParams(size=384, distance=Distance.COSINE),
            )
        try:
            self.client.create_payload_index(
                collection_name=self.collection_name,
                field_name="type",
                field_schema=PayloadSchemaType.KEYWORD,
            )
        except Exception:
            pass

    def _ensure_job_collection_exists(self):
        if not self.client:
            return
        collections = self.client.get_collections().collections
        if not any(c.name == self.job_collection for c in collections):
            self.client.create_collection(
                collection_name=self.job_collection,
                vectors_config=VectorParams(size=384, distance=Distance.COSINE),
            )
        indexes = [
            ("is_active", PayloadSchemaType.BOOL),
            ("is_india_job", PayloadSchemaType.BOOL),
            ("city", PayloadSchemaType.KEYWORD),
            ("country", PayloadSchemaType.KEYWORD),
            ("source", PayloadSchemaType.KEYWORD),
            ("remote_type", PayloadSchemaType.KEYWORD),
        ]
        for field_name, field_schema in indexes:
            try:
                self.client.create_payload_index(
                    collection_name=self.job_collection,
                    field_name=field_name,
                    field_schema=field_schema,
                )
            except Exception:
                pass

    @staticmethod
    def _point_id(namespace: str, entity_id: str) -> str:
        return str(uuid.uuid5(uuid.NAMESPACE_URL, f"intelliresume:{namespace}:{entity_id}"))

    def insert_embedding(
        self,
        entity_id: str,
        text: str,
        vector: np.ndarray,
        entity_type: str,
        metadata: Optional[Dict[str, Any]] = None,
    ):
        if not self.client:
            return
        payload: Dict[str, Any] = {"entity_id": str(entity_id), "type": entity_type, "text": text}
        if metadata:
            payload.update(metadata)
        self.client.upsert(
            collection_name=self.collection_name,
            points=[
                PointStruct(
                    id=self._point_id(entity_type, str(entity_id)),
                    vector=vector.tolist(),
                    payload=payload,
                )
            ],
        )

    def upsert_embeddings_batch(
        self,
        items: Iterable[Tuple[str, str, np.ndarray, str, Optional[Dict[str, Any]]]],
    ) -> int:
        if not self.client:
            return 0
        points: List[PointStruct] = []
        for entity_id, text, vector, entity_type, metadata in items:
            payload: Dict[str, Any] = {"entity_id": str(entity_id), "type": entity_type, "text": text}
            if metadata:
                payload.update(metadata)
            points.append(
                PointStruct(
                    id=self._point_id(entity_type, str(entity_id)),
                    vector=vector.tolist(),
                    payload=payload,
                )
            )
        if not points:
            return 0
        self.client.upsert(collection_name=self.collection_name, points=points)
        return len(points)

    def upsert_job_embeddings_batch(
        self,
        items: Iterable[Tuple[str, np.ndarray, Dict[str, Any]]],
    ) -> int:
        """Upsert enriched job listing vectors into the `job_embeddings` collection."""
        if not self.client:
            return 0
        points: List[PointStruct] = []
        for job_id, vector, payload in items:
            points.append(
                PointStruct(
                    id=self._point_id("job_listing", str(job_id)),
                    vector=vector.tolist(),
                    payload=payload,
                )
            )
        if not points:
            return 0
        self.client.upsert(collection_name=self.job_collection, points=points)
        return len(points)

    def update_job_active_flags(self, job_ids: Sequence[str], is_active: bool = False) -> None:
        if not self.client or not job_ids:
            return
        point_ids = [self._point_id("job_listing", str(jid)) for jid in job_ids]
        try:
            self.client.set_payload(
                collection_name=self.job_collection,
                payload={"is_active": is_active},
                points=point_ids,
            )
        except Exception:
            pass

    def search_job_embeddings(
        self,
        vector: np.ndarray,
        limit: int = 25,
        india_only: bool = False,
        city: Optional[str] = None,
        remote_only: bool = False,
        active_only: bool = True,
    ):
        if not self.client:
            return []
        conditions = []
        if active_only:
            conditions.append(FieldCondition(key="is_active", match=MatchValue(value=True)))
        if india_only:
            conditions.append(FieldCondition(key="is_india_job", match=MatchValue(value=True)))
        if city:
            conditions.append(FieldCondition(key="city", match=MatchValue(value=city)))
        if remote_only:
            conditions.append(FieldCondition(key="remote_type", match=MatchValue(value="remote")))

        query_filter = Filter(must=conditions) if conditions else None
        response = self.client.query_points(
            collection_name=self.job_collection,
            query=vector.tolist(),
            query_filter=query_filter,
            limit=limit,
            with_payload=True,
        )
        return response.points

    def search_similar(self, vector: np.ndarray, entity_type: str, limit: int = 5):
        if not self.client:
            return []
        if entity_type == "job":
            # Prefer `job_embeddings` when populated; fall back to legacy collection.
            try:
                pts = self.search_job_embeddings(vector=vector, limit=limit, active_only=True)
                if pts:
                    return pts
            except Exception:
                pass
        query_filter = Filter(
            must=[FieldCondition(key="type", match=MatchValue(value=entity_type))]
        )
        response = self.client.query_points(
            collection_name=self.collection_name,
            query=vector.tolist(),
            query_filter=query_filter,
            limit=limit,
            with_payload=True,
        )
        return response.points


qdrant_db = QdrantService()
