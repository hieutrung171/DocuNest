import re
import unicodedata
from uuid import uuid4


def normalize(text: str) -> str:
    return " ".join(unicodedata.normalize("NFC", text).casefold().split())


def resolve_citations(answer: str, chunks: list[dict], attached_pages: list[int]) -> tuple[str, list[dict]]:
    citations = []
    seen = set()

    def resolve(match: re.Match) -> str:
        index = int(match[1]) - 1
        if not 0 <= index < len(chunks):
            return ""
        chunk = chunks[index]
        document = chunk.get("document_id")
        page = chunk.get("page_number")
        if not document or not page or int(page) <= 0:
            return ""
        quote = match[2].strip()
        snippet = chunk.get("snippet") or ""
        if quote == "@visual":
            # Attached pages occupy the first slots in the same order as the PDF.
            if index >= len(attached_pages) or attached_pages[index] != int(page):
                return ""
            quote = snippet
        else:
            evidence = normalize(quote)
            if len(evidence) < 12 or evidence not in normalize(snippet):
                return ""
        key = (document, int(page))
        if key not in seen:
            seen.add(key)
            citations.append({
                "id": f"cit_{uuid4().hex[:8]}",
                "sourceType": "document",
                "documentId": str(document),
                "documentTitle": chunk.get("document_title", "Tài liệu"),
                "pageNumber": int(page),
                "snippet": quote[:240],
                "similarityScore": chunk.get("similarity_score", 0.8),
            })
        return ""

    # Chấp nhận cả [[S4|...]], [[S#4|...]], [[S 4|...]] hoặc ngoặc đơn [S#4|...]
    clean = re.sub(
        r"[ \t]*\[{1,2}S\s*#?\s*(\d{1,4})\s*\|([^\n\]]*?)\]{1,2}",
        resolve,
        answer,
        flags=re.IGNORECASE,
    )
    # Dọn nốt mọi thẻ nội bộ bị lỗi cú pháp nếu LLM sinh lệch định dạng
    clean = re.sub(r"[ \t]*\[\[S[^\n\]]*\]\]", "", clean, flags=re.IGNORECASE)
    return clean.strip(), citations
