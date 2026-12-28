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


_chroma_client = None
_chroma_collection = None


def _is_chroma_disabled() -> bool:
    """Tắt ChromaDB cục bộ trên Render Free (512MB RAM + ổ đĩa tạm) để tránh OOM;
    hệ thống tự động dùng bộ truy xuất Hybrid RAG thuần Python đọc trực tiếp từ PostgreSQL."""
    return bool((settings.render_external_url or "").strip())


def _get_collection():
    global _chroma_client, _chroma_collection
    if _is_chroma_disabled():
        return None
    if _chroma_collection is not None:
        return _chroma_collection

    import chromadb

    settings.chroma_db_dir.mkdir(parents=True, exist_ok=True)
    _chroma_client = chromadb.PersistentClient(path=str(settings.chroma_db_dir))
    _chroma_collection = _chroma_client.get_or_create_collection(
        name=_COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
        embedding_function=None,
    )
    return _chroma_collection


def index_document_chunks(
    document_id: str,
    user_id: str,
    subject_id: str,
    document_title: str,
    text: str | None,
) -> int:
    """
    Đánh chỉ mục các đoạn văn bản của tài liệu vào ChromaDB.
    Chia chunk NGHIÊM NGẶT trong phạm vi từng trang/slide riêng biệt (không cắt ngang ranh giới trang)
    và lưu chính xác page_number (1-indexed) trong metadata.
    """
    if not text or not text.strip():
        return 0

    pages = _extract_pages_for_search(text, disk_path_str=None, file_type="pdf")
    if not pages:
        return 0

    paged_chunks: list[tuple[int, str]] = []
    for page_num, page_body in pages:
        for part in chunk_text(page_body, chunk_size=900, overlap=120):
            if part:
                paged_chunks.append((int(page_num), part))

    if not paged_chunks:
        return 0

    # Giới hạn tối đa 120 chunks phân bố đều với giáo trình rất dài
    max_chunks = 120
    if len(paged_chunks) > max_chunks:
        step = len(paged_chunks) / max_chunks
        paged_chunks = [paged_chunks[int(i * step)] for i in range(max_chunks)]

    try:
        collection = _get_collection()
        if collection is None:
            return len(paged_chunks)
        collection.delete(where={"document_id": document_id})
        ids = [f"{document_id}_chunk_{i}" for i in range(len(paged_chunks))]
        docs_text = [body for _, body in paged_chunks]
        metadatas = [
            {
                "document_id": document_id,
                "user_id": user_id,
                "subject_id": subject_id,
                "document_title": document_title[:200],
                "page_number": int(page_num),
                "chunk_index": i,
            }
            for i, (page_num, _) in enumerate(paged_chunks)
        ]
        collection.add(
            ids=ids,
            documents=docs_text,
            embeddings=_embed_texts(docs_text),
            metadatas=metadatas,
        )
        return len(paged_chunks)
    except Exception:
        return 0


def delete_document_chunks(document_id: str) -> None:
    """Xóa vector chunks của tài liệu khỏi ChromaDB."""
    try:
        collection = _get_collection()
        if collection is None:
            return
        collection.delete(where={"document_id": document_id})
    except Exception:
        pass


def delete_user_chunks(user_id: str) -> None:
    """Xóa toàn bộ vector chunks của người dùng khỏi ChromaDB khi xóa tài khoản."""
    try:
        collection = _get_collection()
        if collection is None:
            return
        collection.delete(where={"user_id": user_id})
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
        if collection is None:
            return []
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
                    "page_number": meta.get("page_number"),
                    "chunk_index": meta.get("chunk_index", idx),
                    "snippet": doc_text,
                    "similarity_score": similarity,
                }
            )
        return matches
    except Exception:
        return []


_VI_STOPWORDS = {
    "là", "như", "nào", "gì", "của", "và", "các", "trong", "cho", "về", "với",
    "một", "những", "được", "có", "không", "từ", "đến", "khi", "thế", "sao",
    "hãy", "giải", "thích", "trình", "bày", "nêu", "cho", "biết", "tôi", "mình",
    "bạn", "tài", "liệu", "này", "đó", "thuật", "toán", "khái", "niệm", "the",
    "is", "are", "what", "how", "why", "of", "in", "to", "a", "an",
}


_PAGE_CACHE: dict[str, list[tuple[int, str]]] = {}


def _extract_pages_for_search(
    extracted_text: str | None,
    disk_path_str: str | None,
    file_type: str,
) -> list[tuple[int, str]]:
    """Lấy danh sách (page_number, page_text) chính xác từng trang/slide (có cache RAM siêu nhanh)."""
    import re
    from pathlib import Path

    if extracted_text:
        marker_pattern = re.compile(r"(?:^|\n)---\s*Trang\s+(\d+)\s*---\s*\n")
        matches = list(marker_pattern.finditer(extracted_text))
        if matches:
            pages: list[tuple[int, str]] = []
            for i, m in enumerate(matches):
                page_num = int(m.group(1))
                start = m.end()
                end = matches[i + 1].start() if i + 1 < len(matches) else len(extracted_text)
                body = extracted_text[start:end].strip()
                if body:
                    pages.append((page_num, body))
            if pages:
                return pages

    # Fallback cho PDF đã upload trước khi gắn nhãn trang: đọc 1 lần rồi lưu cache RAM
    if disk_path_str and file_type == "pdf":
        if disk_path_str in _PAGE_CACHE:
            return _PAGE_CACHE[disk_path_str]
        p = Path(disk_path_str)
        if p.is_file():
            try:
                from pypdf import PdfReader

                reader = PdfReader(str(p))
                pages = []
                for idx, page in enumerate(reader.pages, start=1):
                    txt = (page.extract_text() or "").strip()
                    if txt:
                        pages.append((idx, txt))
                if pages:
                    if len(_PAGE_CACHE) > 20:
                        _PAGE_CACHE.clear()
                    _PAGE_CACHE[disk_path_str] = pages
                    return pages
            except Exception:
                pass

    # Fallback cho file DOCX/TXT/MD không có marker "--- Trang X ---"
    if extracted_text and extracted_text.strip():
        parts = chunk_text(extracted_text, chunk_size=1200, overlap=150)
        if parts:
            return [(idx, part) for idx, part in enumerate(parts, start=1)]

    return []


def parse_page_references(query: str) -> list[int]:
    """Tìm các số trang/slide người dùng nhắc trong câu hỏi (vd: 'trang 47', 'slide 12', 'trang 10-12')."""
    found: list[int] = []
    pattern = re.compile(
        r"\b(?:trang|slide|page|tr\.?)\s*(\d{1,4})(?:\s*(?:-|–|đến|tới)\s*(\d{1,4}))?",
        re.IGNORECASE,
    )
    for m in pattern.finditer(query or ""):
        start = int(m.group(1))
        end = int(m.group(2)) if m.group(2) else start
        if end < start:
            start, end = end, start
        for n in range(start, min(end, start + 3) + 1):
            if n > 0 and n not in found:
                found.append(n)
    return found[:4]


def get_pdf_page_count(disk_path_str: str | None) -> int:
    from pathlib import Path

    if not disk_path_str or not Path(disk_path_str).is_file():
        return 0
    try:
        from pypdf import PdfReader

        return len(PdfReader(disk_path_str).pages)
    except Exception:
        return 0


def get_specific_pages(
    document_id: str,
    document_title: str,
    extracted_text: str | None,
    disk_path_str: str | None,
    file_type: str,
    page_numbers: list[int],
) -> list[dict[str, Any]]:
    """Lấy chính xác nội dung các trang người dùng chỉ định (kể cả trang chủ yếu là hình/sơ đồ)."""
    pages = _extract_pages_for_search(extracted_text, disk_path_str, file_type)
    page_map = {pnum: txt for pnum, txt in pages}
    max_page = get_pdf_page_count(disk_path_str) if file_type == "pdf" else 0
    if not max_page and page_map:
        max_page = max(page_map)

    results: list[dict[str, Any]] = []
    for pn in page_numbers:
        if pn not in page_map and pn > max_page:
            continue
        txt = page_map.get(pn, "").strip()
        results.append(
            {
                "document_id": document_id,
                "document_title": document_title,
                "page_number": pn,
                "snippet": txt[:2000]
                or "(Trang này chủ yếu là hình ảnh/sơ đồ — xem ảnh trang được đính kèm)",
                "similarity_score": 0.99,
                "raw_score": 999.0,
                "explicit_page": True,
            }
        )
    return results


def extract_pdf_pages_bytes(disk_path_str: str | None, page_numbers: list[int]) -> bytes | None:
    """Cắt riêng các trang PDF thành 1 file PDF nhỏ để gửi cho Gemini đọc cả hình vẽ/sơ đồ."""
    import io
    from pathlib import Path

    if not disk_path_str or not page_numbers or not Path(disk_path_str).is_file():
        return None
    try:
        from pypdf import PdfReader, PdfWriter

        reader = PdfReader(disk_path_str)
        writer = PdfWriter()
        added = 0
        for pn in page_numbers:
            if 1 <= pn <= len(reader.pages):
                writer.add_page(reader.pages[pn - 1])
                added += 1
        if not added:
            return None
        buf = io.BytesIO()
        writer.write(buf)
        return buf.getvalue()
    except Exception:
        return None


def get_document_overview_pages(
    document_id: str,
    document_title: str,
    extracted_text: str | None,
    disk_path_str: str | None = None,
    file_type: str = "pdf",
    max_pages: int = 2,
) -> list[dict[str, Any]]:
    """Lấy các trang mở đầu của tài liệu để trả lời các câu hỏi tổng quan."""
    pages = _extract_pages_for_search(extracted_text, disk_path_str, file_type)
    results: list[dict[str, Any]] = []
    for pnum, txt in pages[:max_pages]:
        results.append(
            {
                "document_id": document_id,
                "document_title": document_title,
                "page_number": pnum,
                "snippet": txt[:900],
                "similarity_score": 0.6,
                "raw_score": 0.5,
            }
        )
    return results


def _cosine_dot(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))


def search_document_pages(
    query: str,
    document_id: str,
    document_title: str,
    extracted_text: str | None,
    disk_path_str: str | None = None,
    file_type: str = "pdf",
    top_k: int = 4,
) -> list[dict[str, Any]]:
    """
    Hybrid retrieval (Exact Keyword/BM25 + Heading/Definition Boost + Vector Cosine Similarity)
    trên từng trang/slide riêng biệt để slide định nghĩa chính xác (vd: BFS, DFS, A*, UML) luôn đứng #1.
    """
    import re

    pages = _extract_pages_for_search(extracted_text, disk_path_str, file_type)
    if not pages:
        return []

    raw_tokens = re.findall(r"[a-zA-Z0-9À-ỹ\*\+\-_]+", query.lower())
    keywords = [t for t in raw_tokens if len(t) >= 2 and t not in _VI_STOPWORDS]
    if not keywords:
        keywords = [t for t in raw_tokens if len(t) >= 2]
    if not keywords:
        return []

    unique_kws = list(dict.fromkeys(keywords))
    # Keep adjacent words together when ranking similarly named concepts.
    phrases = [" ".join(raw_tokens[i:i + 3]) for i in range(len(raw_tokens) - 2)
               if all(word in unique_kws for word in raw_tokens[i:i + 3])]
    is_definition_query = any(
        phrase in query.lower()
        for phrase in ("là gì", "định nghĩa", "khái niệm", "what is", "define", "nghĩa là")
    )

    # Tính document frequency (IDF-like) và query embedding cho hybrid scoring
    total_pages = len(pages)
    query_vec = _embed_text(query)
    lower_pages = [(pnum, txt, txt.lower()) for pnum, txt in pages]
    df: dict[str, int] = {
        kw: sum(1 for _, _, low in lower_pages if kw in low)
        for kw in unique_kws
    }

    scored: list[tuple[float, int, str]] = []
    for pnum, txt, low in lower_pages:
        score = 0.0
        matched_kws = 0
        # Lấy tiêu đề / phần mở đầu của slide (2 dòng đầu hoặc 140 ký tự đầu) để thưởng khớp tiêu đề
        heading_zone = " ".join(low.splitlines()[:2])[:160]

        for kw in unique_kws:
            is_short_tech = len(kw) <= 5 and kw.isascii()
            if is_short_tech:
                pattern = rf"(?<![a-z0-9]){re.escape(kw)}(?![a-z0-9])"
                hits = len(re.findall(pattern, low))
                in_heading = bool(re.search(pattern, heading_zone))
            else:
                pattern = rf"(?<!\w){re.escape(kw)}(?!\w)"
                hits = len(re.findall(pattern, low))
                in_heading = bool(re.search(pattern, heading_zone))

            if hits > 0:
                matched_kws += 1
                rarity = max(0.6, math.log(1.0 + (total_pages + 1.0) / (df[kw] + 1.0)) * 2.2)
                # Thưởng mạnh cho từ khóa kỹ thuật ngắn khớp chính xác (BFS, DFS, A*, UML, UCS...)
                tech_mult = 1.65 if is_short_tech else 1.0
                score += min(hits, 5) * rarity * tech_mult
                # Slide có từ khóa nằm ngay tiêu đề / dòng đầu tiên thường là slide định nghĩa chính
                if in_heading:
                    score += 3.5 * tech_mult

        if matched_kws > 0:
            # Phạt nhẹ slide mục lục/tổng quan quá ngắn hoặc liệt kê quá nhiều gạch đầu dòng chương
            is_toc_like = (
                pnum <= 3
                and any(tok in heading_zone for tok in ("nội dung", "mục lục", "outline", "agenda", "giới thiệu"))
            )
            toc_penalty = -2.0 if is_toc_like else 0.0

            # Thưởng nếu câu hỏi dạng "là gì" và trang có cấu trúc giải thích/định nghĩa
            def_bonus = 0.0
            if is_definition_query and any(
                marker in low
                for marker in ("định nghĩa", "ý tưởng", "nguyên tắc", "cấu trúc", "hàng đợi", "ngăn xếp", "độ phức tạp", "là thuật toán", "mở rộng")
            ):
                def_bonus = 1.4

            # Vector cosine similarity (hybrid boost)
            vec_sim = max(0.0, _cosine_dot(query_vec, _embed_text(txt[:1200])))
            vec_bonus = vec_sim * 2.2

            length_bonus = min(len(txt), 1200) / 1200.0 * 0.6
            coverage_bonus = (matched_kws / len(unique_kws)) * 2.5
            flat = " ".join(low.split())
            phrase_bonus = sum(7 if phrase in heading_zone else 4 for phrase in set(phrases) if phrase in flat)
            total_score = score + length_bonus + coverage_bonus + vec_bonus + def_bonus + toc_penalty
            if not is_toc_like:
                total_score += min(phrase_bonus, 21)
            scored.append((total_score, pnum, txt))

    scored.sort(key=lambda x: x[0], reverse=True)
    top_hits = scored[:top_k]
    if not top_hits:
        return []

    max_score = max(top_hits[0][0], 1.0)
    results: list[dict[str, Any]] = []
    for sc, pnum, txt in top_hits:
        start = 0
        if len(txt) > 1100:
            matches = [re.search(r"\s+".join(map(re.escape, phrase.split())), txt, re.I) for phrase in phrases]
            positions = [match.start() for match in matches if match]
            if positions:
                start = max(0, min(min(positions) - 240, len(txt) - 1100))
        results.append(
            {
                "document_id": document_id,
                "document_title": document_title,
                "page_number": pnum,
                "snippet": txt[start:start + 1100],
                "similarity_score": round(min(0.99, max(0.55, sc / max_score)), 3),
                "raw_score": round(sc, 3),
            }
        )
    return results
