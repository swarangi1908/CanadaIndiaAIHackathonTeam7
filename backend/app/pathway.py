"""
Guideline excerpts for the CCS pathway nodes.

Each node has one retrieval question. The answer is a list of verbatim passages from the indexed
CCS PDFs (with page numbers) whose rerank score clears MIN_SCORE. When nothing clears it, the node
says so (`not-found`): a weak match is never shown as if it supported the step.

Results are cached in backend/cache/ and recomputed when the index or the questions change.
"""

from __future__ import annotations

import hashlib
import json
import threading

from . import config, guidelines

MIN_SCORE = 0.62  # calibrated on rerank-v5.0-pro (0.60 on rerank-v3.5)
SECOND_QUOTE_WITHIN = 0.1  # a second quote must score close to the best one
MAX_QUOTES = 2

# Node id (as in the frontend's pathway layout) -> retrieval question.
NODE_QUERIES: dict[str, str] = {
    "suspected-acs": "diagnosis of acute myocardial infarction: rise and fall of cardiac troponin with symptoms of ischemia",
    "ecg-ste": "obtain and interpret a 12-lead ECG within 10 minutes of first medical contact for STEMI diagnosis",
    "stemi": "primary PCI reperfusion strategy and first medical contact to device time target",
    "trop-rising": "serial high-sensitivity troponin rising above the 99th percentile upper reference limit",
    "not-rising": "troponin elevation without dynamic change, myocardial injury without infarction",
    "nstemi": "non-ST-elevation myocardial infarction (NSTEMI) classification",
    "risk-strat": "stages of myocardial tissue injury severity classification of acute MI",
    "antiplatelet": "dual antiplatelet therapy with ASA and a P2Y12 inhibitor after acute coronary syndrome",
    "invasive": "NSTE-ACS planned invasive management, P2Y12 inhibitor pretreatment before coronary angiography",
    "secondary": "after a heart attack: medications, cardiac rehabilitation and follow-up appointments",
}

_cache: dict | None = None
_lock = threading.Lock()


def _key() -> str:
    idx = guidelines.index()
    h = hashlib.sha256(json.dumps([NODE_QUERIES, MIN_SCORE, SECOND_QUOTE_WITHIN, MAX_QUOTES, config.RERANK_MODEL, len(idx.chunks)]).encode())
    h.update(guidelines._fingerprint().encode())
    return h.hexdigest()[:16]


def _quote(hit: dict) -> dict:
    return {"sourceId": hit["source"], "page": hit["page"], "text": hit["text"], "score": hit["score"]}


def excerpts() -> dict:
    """{nodeId: {status, query, quotes[], bestScore}} for every pathway node."""
    global _cache
    with _lock:
        key = _key()
        if _cache and _cache.get("key") == key:
            return _cache["nodes"]
        path = config.CACHE_DIR / "pathway_excerpts.json"
        if path.exists():
            disk = json.loads(path.read_text(encoding="utf-8"))
            if disk.get("key") == key:
                _cache = disk
                return disk["nodes"]
        nodes = {}
        for node_id, query in NODE_QUERIES.items():
            hits = guidelines.index().search(query, k=4)
            top = hits[0]["score"] if hits else 0
            good = [_quote(h) for h in hits if h["score"] >= max(MIN_SCORE, top - SECOND_QUOTE_WITHIN)][:MAX_QUOTES]
            nodes[node_id] = {
                "status": "retrieved" if good else "not-found",
                "query": query,
                "quotes": good,
                "bestScore": hits[0]["score"] if hits else None,
            }
        _cache = {"key": key, "nodes": nodes}
        config.CACHE_DIR.mkdir(exist_ok=True)
        path.write_text(json.dumps(_cache, ensure_ascii=False, indent=1), encoding="utf-8")
        return nodes
