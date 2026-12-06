"""Bounded retrieval from public Nivus documentation packaged in the API image."""
from __future__ import annotations

import re
import unicodedata
from functools import lru_cache
from pathlib import Path


APP_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = APP_ROOT.parent if APP_ROOT.name == "backend" else APP_ROOT
MAX_FILES = 160
MAX_FILE_BYTES = 64 * 1024
MAX_TOTAL_BYTES = 2 * 1024 * 1024
MAX_SOURCE_COUNT = 3
MAX_EXCERPT_CHARS = 900
_WORD = re.compile(r"[\wÀ-ÖØ-öø-ÿ]{3,}", re.UNICODE)
_STOPWORDS = {
    "com", "como", "mais", "para", "pela", "pelo", "que", "qual", "quais",
    "quando", "onde", "sobre", "isso", "esta", "está", "este", "essa", "esse",
    "uma", "umas", "uns", "dos", "das", "nos", "nas", "seu", "sua", "seus",
    "suas", "the", "and", "for", "with", "from", "that", "this", "are", "was",
}


def _normalize(value: str) -> str:
    folded = unicodedata.normalize("NFKD", value.casefold())
    return "".join(char for char in folded if not unicodedata.combining(char))


def _terms(value: str) -> set[str]:
    return {term for term in _WORD.findall(_normalize(value)) if term not in _STOPWORDS}


@lru_cache(maxsize=1)
def _load_documents() -> tuple[tuple[str, str], ...]:
    documents: list[tuple[str, str]] = []
    total_bytes = 0
    for folder in ("docs", "knowledge"):
        root = REPO_ROOT / folder
        if root.is_symlink() or not root.is_dir():
            continue
        for path in sorted(root.rglob("*")):
            if len(documents) >= MAX_FILES or total_bytes >= MAX_TOTAL_BYTES:
                return tuple(documents)
            if path.is_symlink() or not path.is_file() or path.suffix.lower() not in {".md", ".txt"}:
                continue
            try:
                byte_limit = min(MAX_FILE_BYTES, MAX_TOTAL_BYTES - total_bytes)
                with path.open("rb") as stream:
                    raw = stream.read(byte_limit)
            except OSError:
                continue
            total_bytes += len(raw)
            relative = path.relative_to(REPO_ROOT).as_posix()
            documents.append((relative, raw.decode("utf-8", errors="replace")))
    return tuple(documents)


def _best_excerpt(text: str, terms: set[str], limit: int = MAX_EXCERPT_CHARS) -> tuple[str, int, int, int]:
    lines = text.splitlines()
    if not lines:
        return "", 0, 0, 0
    scores = [sum(1 for term in terms if term in line_terms) for line_terms in (_terms(line) for line in lines)]
    best = max(range(len(scores)), key=scores.__getitem__)
    start = best
    end = best + 1
    size = len(lines[best])
    while size < limit and (start > 0 or end < len(lines)):
        before = len(lines[start - 1]) + 1 if start > 0 else -1
        after = len(lines[end]) + 1 if end < len(lines) else -1
        if after >= before and end < len(lines) and size + after <= limit:
            size += after
            end += 1
        elif start > 0 and size + before <= limit:
            size += before
            start -= 1
        else:
            break
    excerpt = "\n".join(lines[start:end]).strip()
    if len(excerpt) > limit:
        excerpt = excerpt[:limit]
    return excerpt, start + 1, end, sum(scores[start:end])


def search_local_sources(query: str, limit: int = MAX_SOURCE_COUNT) -> list[dict]:
    """Return a few deterministic excerpts with safe repository-relative citations."""
    terms = _terms(query)
    if not terms:
        return []
    matches = []
    for relative, text in _load_documents():
        excerpt, start, end, score = _best_excerpt(text, terms)
        if score:
            matches.append({
                "path": relative,
                "start_line": start,
                "end_line": end,
                "excerpt": excerpt,
                "score": score,
            })
    matches.sort(key=lambda item: (-item["score"], item["path"]))
    return matches[: max(0, min(int(limit), MAX_SOURCE_COUNT))]


def search_attachment(attachment, query: str) -> dict | None:
    """Select a short, in-memory excerpt from one validated user attachment."""
    terms = _terms(query)
    content = attachment.content
    if not terms or not content.strip():
        return None
    excerpt, start, end, score = _best_excerpt(content, terms, limit=1000)
    if score <= 0:
        return None
    return {
        "filename": attachment.filename,
        "start_line": start,
        "end_line": end,
        "excerpt": excerpt,
    }
