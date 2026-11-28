"""
Document Parser Service
=======================
Responsible for extracting plain text, metadata, page numbers,
and table of contents from uploaded documents:
- PDF: using pypdf
- DOCX: using python-docx
- PPTX: using python-pptx
- TXT & MD: direct text decoding
"""

import os
from typing import Dict, Any, List


def extract_text_from_pdf(file_path: str) -> Dict[str, Any]:
    """
    Extracts text per page and metadata from a PDF file using pypdf.
    Returns:
        dict: {
            "page_count": int,
            "word_count": int,
            "pages": List[{"page_number": int, "text": str}],
            "metadata": dict
        }
    """
    # TODO: Implement pypdf text extraction
    pass


def extract_text_from_docx(file_path: str) -> Dict[str, Any]:
    """
    Extracts paragraphs, headings, and tables from a DOCX file using python-docx.
    Returns:
        dict: {
            "word_count": int,
            "text": str,
            "headings": List[str]
        }
    """
    # TODO: Implement python-docx text extraction
    pass


def extract_text_from_pptx(file_path: str) -> Dict[str, Any]:
    """
    Extracts slides, titles, and text notes from a PPTX presentation using python-pptx.
    Returns:
        dict: {
            "slide_count": int,
            "slides": List[{"slide_number": int, "title": str, "content": str}]
        }
    """
    # TODO: Implement python-pptx text extraction
    pass


def parse_document(file_path: str, file_type: str) -> Dict[str, Any]:
    """
    Unified entry point dispatcher for document parsing.
    """
    ext = file_type.lower()
    if ext == "pdf":
        return extract_text_from_pdf(file_path)
    elif ext in ["docx", "doc"]:
        return extract_text_from_docx(file_path)
    elif ext in ["pptx", "ppt"]:
        return extract_text_from_pptx(file_path)
    elif ext in ["txt", "md"]:
        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
            content = f.read()
            return {"text": content, "word_count": len(content.split())}
    else:
        raise ValueError(f"Unsupported file format: {file_type}")
