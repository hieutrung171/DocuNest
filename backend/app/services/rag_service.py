import hashlib
import math
import re
from typing import Any

from app.core.config import settings

_COLLECTION_NAME = "docunest_chunks_v2"
_EMBED_DIM = 384


def _embed_text(text: str, dim: int = _EMBED_DIM) -> list[float]:
    """Tạo vector embedding cục bộ L2-normalized cho tiếng Việt/Anh không cần tải model ngoài mạng."""
    vec = [0.0] * dim
    normalized = " ".join(text.lower().split())
    if not normalized:
        vec[0] = 1.0
        return vec

    tokens = re.findall(r"\w+", normalized)
    features: list[tuple[str, float]] = [(tok, 2.0) for tok in tokens]
    for i in range(max(0, len(normalized) - 2)):
        features.append((normalized[i : i + 3], 1.0))

    for feat, weight in features:
        digest = hashlib.blake2b(feat.encode("utf-8"), digest_size=8).digest()
        idx = int.from_bytes(digest[:4], "little") % dim
        sign = 1.0 if (digest[4] & 1) == 0 else -1.0
        vec[idx] += sign * weight

    norm = math.sqrt(sum(v * v for v in vec))
    if norm == 0.0:
        vec[0] = 1.0
        return vec
    return [v / norm for v in vec]


def _embed_texts(texts: list[str]) -> list[list[float]]:
    return [_embed_text(text) for text in texts]


def chunk_text(text: str, chunk_size: int = 900, overlap: int = 150) -> list[str]:
    """Chia văn bản dài thành các đoạn nhỏ có gối đầu để phục vụ tìm kiếm RAG."""
    cleaned = " ".join(text.split())
    if not cleaned:
        return []
    if len(cleaned) <= chunk_size:
        return [cleaned]

    chunks: list[str] = []
    start = 0
    while start < len(cleaned):
        end = min(start + chunk_size, len(cleaned))
        chunk = cleaned[start:end].strip()
        if chunk:
            chunks.append(chunk)
        if end >= len(cleaned):
            break
        start = max(end - overlap, start + 1)
    return chunks


def _get_collection():
    import chromadb

    settings.chroma_db_dir.mkdir(parents=True, exist_ok=True)
    client = chromadb.PersistentClient(path=str(settings.chroma_db_dir))
    return client.get_or_create_collection(
        name=_COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
    )


def index_document_chunks(
    document_id: str,
    user_id: str,
    subject_id: str,
    document_title: str,
    text: str | None,
) -> int:
    """Đánh chỉ mục các đoạn văn bản của tài liệu vào ChromaDB."""
    if not text or not text.strip():
        return 0
    chunks = chunk_text(text)
    if not chunks:
        return 0

    # Giới hạn tối đa 80 chunks phân bố đều với giáo trình rất dài để không làm treo CPU
    max_chunks = 80
    if len(chunks) > max_chunks:
        step = len(chunks) / max_chunks
        chunks = [chunks[int(i * step)] for i in range(max_chunks)]

    try:
        collection = _get_collection()
        collection.delete(where={"document_id": document_id})
        ids = [f"{document_id}_chunk_{i}" for i in range(len(chunks))]
        metadatas = [
            {
                "document_id": document_id,
                "user_id": user_id,
                "subject_id": subject_id,
                "document_title": document_title[:200],
                "chunk_index": i,
            }
            for i in range(len(chunks))
        ]
        collection.add(
            ids=ids,
            documents=chunks,
            embeddings=_embed_texts(chunks),
            metadatas=metadatas,
        )
        return len(chunks)
    except Exception:
        return 0


def delete_document_chunks(document_id: str) -> None:
    """Xóa vector chunks của tài liệu khỏi ChromaDB."""
    try:
        collection = _get_collection()
        collection.delete(where={"document_id": document_id})
    except Exception:
        pass


def query_relevant_chunks(
    query: str,
    user_id: str,
    document_id: str | None = None,
    subject_id: str | None = None,
    top_k: int = 4,
) -> list[dict[str, Any]]:
    """Truy vấn các đoạn văn bản liên quan nhất từ ChromaDB."""
    conditions: list[dict[str, Any]] = [{"user_id": user_id}]
    if document_id:
        conditions.append({"document_id": document_id})
    elif subject_id and subject_id != "all":
        conditions.append({"subject_id": subject_id})

    where_filter: dict[str, Any] = (
        conditions[0] if len(conditions) == 1 else {"$and": conditions}
    )

    try:
        collection = _get_collection()
        results = collection.query(
            query_embeddings=_embed_texts([query]),
            n_results=top_k,
            where=where_filter,
        )
        docs = results.get("documents", [[]])[0]
        metas = results.get("metadatas", [[]])[0]
        distances = results.get("distances", [[]])[0]

        matches: list[dict[str, Any]] = []
        for idx, doc_text in enumerate(docs):
            meta = metas[idx] if idx < len(metas) else {}
            dist = distances[idx] if idx < len(distances) else 0.3
            similarity = max(0.0, min(1.0, round(1.0 - float(dist), 3)))
            matches.append(
                {
                    "document_id": meta.get("document_id", document_id or ""),
                    "document_title": meta.get("document_title", "Tài liệu"),
                    "chunk_index": meta.get("chunk_index", idx),
                    "snippet": doc_text,
                    "similarity_score": similarity,
                }
            )
        return matches
    except Exception:
        return []
