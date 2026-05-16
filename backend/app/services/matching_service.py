from sentence_transformers import SentenceTransformer
from sklearn.metrics.pairwise import cosine_similarity
import numpy as np
import faiss
from app.config.settings import settings
import json
from typing import List, Dict, Any

# Load model lazily
_model = None

def get_model():
    global _model
    if _model is None:
        print(f"Loading SentenceTransformer model: {settings.MODEL_NAME}")
        _model = SentenceTransformer(settings.MODEL_NAME)
    return _model

def get_embedding(text: str) -> np.ndarray:
    model = get_model()
    return model.encode(text)

def build_faiss_index(embeddings: np.ndarray):
    # Determine dimension from embeddings
    d = embeddings.shape[1]
    index = faiss.IndexFlatL2(d)
    index.add(embeddings)
    return index

def semantic_match(query_text: str, documents: List[str], top_k: int = 5) -> List[Dict[str, Any]]:
    if not documents:
        return []
    
    model = get_model()
    
    # Get embeddings
    query_emb = model.encode([query_text])
    doc_embs = model.encode(documents)
    
    # Calculate similarity
    sim_scores = cosine_similarity(query_emb, doc_embs)[0]
    
    # Or using FAISS for faster similarity
    d = doc_embs.shape[1]
    index = faiss.IndexFlatIP(d) # Inner product index (equivalent to cosine sim if normalized)
    
    # Normalize vectors for Cosine Similarity with IndexFlatIP
    faiss.normalize_L2(doc_embs)
    faiss.normalize_L2(query_emb)
    
    index.add(doc_embs)
    distances, indices = index.search(query_emb, min(top_k, len(documents)))
    
    results = []
    for i, idx in enumerate(indices[0]):
        if idx != -1: # Valid index
            results.append({
                "document_index": int(idx),
                "similarity_score": float(distances[0][i]),
                "document_text": documents[idx][:200] # Snippet
            })
            
    return results
