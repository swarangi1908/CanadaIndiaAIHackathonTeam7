"""
CCS guideline index: verbatim chunks of the four PDFs in guidelines-ccms/, embedded with Cohere
(embed) and searched with embedding recall followed by Cohere rerank.

Every excerpt this module returns is text copied from a PDF page (after fixing font-glyph
artefacts and joining hyphenated line breaks). Nothing here is written or paraphrased by a model.

The index is built once and cached in backend/cache/ (chunks as JSON, vectors as .npy). It is
rebuilt automatically when a PDF, the chunker version or the embedding model changes.
"""

from __future__ import annotations

import hashlib
import json
import logging
import re
import threading
from dataclasses import asdict, dataclass

import numpy as np
from pypdf import PdfReader

from . import config, llm

logging.getLogger("pypdf").setLevel(logging.ERROR)  # font warnings about fontTools are harmless here

CHUNKER_VERSION = 8
TARGET_CHARS = 700
MAX_CHARS = 1000

# One entry per PDF. `id` matches the frontend's SourceId; `pathwayNodeId` is the node its chip opens.
SOURCES: list[dict] = [
    {
        "id": "ccs-stemi-2019",
        "file": "2019-STEMI-Guidelines.pdf",
        "chip": "CCS STEMI 2019",
        "audience": "clinician",
        "title": "2019 CCS/CAIC Guidelines on the Acute Management of ST-Elevation Myocardial Infarction: "
        "Focused Update on Regionalization and Reperfusion",
        "publisher": "Canadian Cardiovascular Society / Canadian Association of Interventional Cardiology",
        "pathwayNodeId": "ecg-ste",
    },
    {
        "id": "ccs-ami",
        "file": "PIIS0828282X2301735X.pdf",
        "chip": "CCS-AMI",
        "audience": "clinician",
        "title": "The CCS Classification of Acute Atherothrombotic Myocardial Infarction Based on Stages of "
        "Tissue Injury Severity: An Expert Consensus Statement",
        "publisher": "Canadian Cardiovascular Society",
        "pathwayNodeId": "nstemi",
    },
    {
        "id": "ccs-antiplatelet-2023",
        "file": "PIIS0828282X2301841X.pdf",
        "chip": "Antiplatelet 2023",
        "audience": "clinician",
        "title": "CCS/CAIC 2023 Focused Update of the Guidelines for the Use of Antiplatelet Therapy",
        "publisher": "Canadian Cardiovascular Society / Canadian Association of Interventional Cardiology",
        "pathwayNodeId": "antiplatelet",
    },
    {
        "id": "ccs-secondary-prevention",
        "file": "CCS-AfterYourHeartAttack-EN_Oct2026.pdf",
        "chip": "CCS patient guide",
        "audience": "patient",
        "title": "Your Health after a Heart Attack",
        "publisher": "Canadian Cardiovascular Society",
        "pathwayNodeId": "secondary",
    },
]
SOURCE_BY_ID = {s["id"]: s for s in SOURCES}

# Font glyphs that pypdf cannot map (Elsevier PDFs). Order matters: longer codes first.
_GLYPHS = [
    ("/C211", "©"),
    ("/C19e", "é"),
    ("/C19E", "É"),
    ("/C15", "•"),
    ("/C20", "≤"),
    ("/C21", "≥"),
    ("/C22", "×"),
    ("/C2", "×"),
    ("¼", "="),
    ("þ", "+"),
    ("ﬁ", "fi"),
    ("ﬂ", "fl"),
    ("ﬀ", "ff"),
    ("ﬃ", "ffi"),
    ("ﬄ", "ffl"),
]


@dataclass
class Chunk:
    id: str
    source: str
    page: int  # 1-based page number in the PDF
    text: str


# --------------------------------------------------------------------------- text extraction


def _clean(text: str) -> str:
    text = re.sub(r"/C0(?=\d)", "−", text)  # minus sign before a number
    # Elsevier fonts: "‡"/"£" before a number are ≥/≤ (checked against the rendered page);
    # a "‡" anywhere else is a real footnote mark and stays.
    text = re.sub(r"‡(?=\s?\d)", "≥", text)
    text = re.sub(r"£(?=\s?\d)", "≤", text)
    for a, b in _GLYPHS:
        text = text.replace(a, b)
    text = re.sub(r"/C\d+", "", text)  # any glyph code left over carries no meaning
    return text


def _page_texts(path) -> list[str]:
    return [_clean(p.extract_text() or "") for p in PdfReader(str(path)).pages]


def _strip_running_lines(pages: list[str]) -> list[list[str]]:
    """Drop short lines that repeat on many pages (running heads, journal footers, page furniture)."""
    lines = [[ln.strip() for ln in p.splitlines()] for p in pages]
    counts: dict[str, int] = {}
    for pl in lines:
        for ln in set(pl):
            if ln and len(ln) < 90:
                counts[ln] = counts.get(ln, 0) + 1
    limit = max(3, int(len(pages) * 0.3))
    repeated = {ln for ln, n in counts.items() if n >= limit}
    return [[ln for ln in pl if ln and ln not in repeated] for pl in lines]


def _paragraph_text(lines: list[str]) -> str:
    """Join PDF lines into running text: undo end-of-line hyphenation, keep bullets on new lines."""
    out = ""
    for ln in lines:
        if not out:
            out = ln
        elif re.search(r"[a-z]-$", out) and re.match(r"[a-z]", ln):
            out = out[:-1] + ln
        elif ln.startswith("•"):
            out += "\n" + ln
        else:
            out += " " + ln
    return re.sub(r"[ \t]+", " ", out).strip()


_SENT = re.compile(r"(?<=[.;:?!])\s+(?=[A-Z•(])|\n")


def _sentences(text: str) -> list[str]:
    return [s.strip() for s in _SENT.split(text) if s.strip()]


_FRENCH = re.compile(r"\b(les|des|est|une|du|dans|pour|avec|sont|nous|et|la|le|leur|au|aux|qui|que|ou|sur)\b")
_FRENCH_ONLY = re.compile(r"\b(les|des|dans|sont|une|d’un|d’une|l’\w+)\b")
_FRONT_MATTER = re.compile(r"Corresponding author|E-mail:|Received for publication|See page \d+ for disclosure")


def _is_french(sentence: str) -> bool:
    """The journal articles carry a French abstract; the app quotes the English text only."""
    if len(_FRENCH_ONLY.findall(sentence)) >= 2:  # English and French columns run together
        return True
    return len(_FRENCH.findall(sentence)) / (len(sentence.split()) or 1) >= 0.08


def _join(sents: list[str]) -> str:
    """Join sentences into chunk text; bullet points keep their own line."""
    return "".join(("\n" if s.startswith("•") and i else " " if i else "") + s for i, s in enumerate(sents))


def _chunks_for(source: dict) -> list[Chunk]:
    pages = _page_texts(config.GUIDELINES_DIR / source["file"])
    page_lines = _strip_running_lines(pages)
    chunks: list[Chunk] = []
    for pno, lines in enumerate(page_lines, start=1):
        # The reference list is long and never useful as an excerpt: stop at it.
        if "References" in lines:
            lines = lines[: lines.index("References")]
            stop = True
        else:
            stop = False
        sents = [s for s in _sentences(_paragraph_text(lines)) if not _is_french(s)]
        buf: list[str] = []
        for s in sents:
            if len(s) > MAX_CHARS:  # tables flattened into one run: cut hard
                s = s[:MAX_CHARS]
            if buf and len(_join(buf + [s])) > TARGET_CHARS:
                chunks.append(Chunk(f"{source['id']}:{pno}:{len(chunks)}", source["id"], pno, _join(buf)))
                buf = buf[-1:] if len(buf[-1]) < 250 else []  # one sentence of overlap
            buf.append(s)
        if buf and len(_join(buf)) > 60:
            chunks.append(Chunk(f"{source['id']}:{pno}:{len(chunks)}", source["id"], pno, _join(buf)))
        if stop:
            break
    return [c for c in chunks if not _FRONT_MATTER.search(c.text)]  # author/contact blocks


# --------------------------------------------------------------------------- index


def _fingerprint() -> str:
    h = hashlib.sha256(f"{CHUNKER_VERSION}|{config.EMBED_MODEL}".encode())
    for s in SOURCES:
        p = config.GUIDELINES_DIR / s["file"]
        st = p.stat()
        h.update(f"{s['id']}|{s['file']}|{st.st_size}|{int(st.st_mtime)}".encode())
    return h.hexdigest()[:16]


def _normalise(vecs: list[list[float]]) -> np.ndarray:
    m = np.asarray(vecs, dtype=np.float32)
    return m / np.linalg.norm(m, axis=1, keepdims=True)


def _embed_documents(texts: list[str]) -> tuple[np.ndarray, str]:
    """Embed all chunks; the first batch settles the model (configured, or its fallback)."""
    vecs, model = llm.embed_any(texts[:96], "search_document")
    for i in range(96, len(texts), 96):
        vecs = vecs + llm.embed(texts[i : i + 96], "search_document", model)
    return _normalise(vecs), model


class Index:
    def __init__(self, chunks: list[Chunk], vectors: np.ndarray, model: str):
        self.chunks = chunks
        self.vectors = vectors
        self.model = model  # queries must be embedded with the same model as the chunks

    def search(self, query: str, k: int = 3, sources: list[str] | None = None, recall: int = 30) -> list[dict]:
        """Embedding recall, then Cohere rerank. Returns verbatim chunks with source, page and score."""
        q = _normalise(llm.embed([query], "search_query", self.model))[0]
        scores = self.vectors @ q
        order = [i for i in np.argsort(-scores) if not sources or self.chunks[i].source in sources][:recall]
        if not order:
            return []
        res = llm.rerank(query, [self.chunks[i].text for i in order], top_n=min(k, len(order)))
        return [{**asdict(self.chunks[order[r.index]]), "score": round(float(r.relevance_score), 4)} for r in res.results]


_index: Index | None = None
_lock = threading.Lock()


def index() -> Index:
    global _index
    with _lock:
        if _index is None:
            _index = _load_or_build()
        return _index


def _load_or_build() -> Index:
    fp = _fingerprint()
    meta_path = config.CACHE_DIR / "guidelines_chunks.json"
    vec_path = config.CACHE_DIR / "guidelines_vectors.npy"
    if meta_path.exists() and vec_path.exists():
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        if meta.get("fingerprint") == fp:
            llm.ACTIVE["embed"] = meta["model"]
            return Index([Chunk(**c) for c in meta["chunks"]], np.load(vec_path), meta["model"])
    chunks = [c for s in SOURCES for c in _chunks_for(s)]
    vectors, model = _embed_documents([c.text for c in chunks])
    config.CACHE_DIR.mkdir(exist_ok=True)
    np.save(vec_path, vectors)
    meta_path.write_text(
        json.dumps({"fingerprint": fp, "model": model, "chunks": [asdict(c) for c in chunks]}, ensure_ascii=False),
        encoding="utf-8",
    )
    return Index(chunks, vectors, model)


def sources() -> list[dict]:
    """The four documents, as the frontend's GuidelineSource plus page and chunk counts."""
    idx = index()
    out = []
    for s in SOURCES:
        mine = [c for c in idx.chunks if c.source == s["id"]]
        out.append(
            {
                "id": s["id"],
                "chip": s["chip"],
                "title": s["title"],
                "publisher": s["publisher"],
                "audience": s["audience"],
                "pathwayNodeId": s["pathwayNodeId"],
                "file": s["file"],
                "pagesIndexed": len({c.page for c in mine}),
                "chunks": len(mine),
            }
        )
    return out
