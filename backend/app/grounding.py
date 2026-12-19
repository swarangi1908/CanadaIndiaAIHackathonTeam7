"""
Citations for grounded answers.

1. Cohere's own citation spans: every span that points at a CCS passage gets a numbered marker [n].
2. Span check: each Cohere span pointing at a CCS passage is scored against that passage with
   Rerank; spans below SPAN_MIN are dropped (Cohere sometimes cites a passage that only shares
   words with the claim).
3. Rerank verification: command-a-plus often cites only the case document even when a sentence
   restates a CCS passage. Each sentence without a CCS marker is scored against the retrieved
   passages with Cohere Rerank; if one clearly supports it (score >= VERIFY_MIN), it is cited too.
   On real outputs, supported sentences scored 0.67-0.83 and patient-fact sentences at most 0.34.

Each citation records `via`: "cohere-citation" or "rerank-verified".
"""

from __future__ import annotations

import re
from concurrent.futures import ThreadPoolExecutor

from . import guidelines, llm

VERIFY_MIN = 0.5
# Cohere's own spans are checked too: the cited claim must not contradict or miss its passage.
# Calibration: a misattributed claim scored 0.22; the weakest correct one 0.46.
SPAN_MIN = 0.3
_NOT_COVERED = re.compile(r"do(es)? not (cover|address|provide)|not covered", re.I)


def _word_end(text: str, pos: int) -> int:
    while pos < len(text) and text[pos].isalnum():
        pos += 1
    return pos


def _sentences(text: str) -> list[tuple[int, int]]:
    """(start, end) of each sentence or bullet worth checking; headings and short lines are skipped."""
    spans = []
    offset = 0
    for line in text.splitlines(keepends=True):
        body = line.rstrip("\n")
        if body.strip() and not body.lstrip().startswith("#"):
            # A sentence ends at . ! ? followed by whitespace or the end of the line (not "34.4").
            for m in re.finditer(r".+?(?:[.!?]+(?=\s|$)|$)", body):
                s, e = offset + m.start(), offset + m.end()
                if len(text[s:e].strip()) >= 25:
                    spans.append((s, e))
        offset += len(line)
    return spans


def _claim(text: str, c) -> str:
    """The cited phrase, extended to the end of its clause when Cohere's span is short."""
    claim = text[c.start:c.end]
    if len(claim) < 25:
        m = re.search(r"[,;.:\n]| and ", text[c.end:])
        claim = text[c.start:c.end + (m.start() if m else len(text) - c.end)]
    return claim.strip(" -*")


def cite(text: str, spans, by_id: dict[str, dict], verify: bool = True) -> tuple[str, list[dict]]:
    """Insert [n] markers and return (marked text, numbered citations with verbatim quotes)."""
    numbers: dict[str, int] = {}
    via: dict[str, str] = {}
    inserts: dict[int, list[int]] = {}

    def add(doc_id: str, pos: int, how: str) -> None:
        n = numbers.setdefault(doc_id, len(numbers) + 1)
        via.setdefault(doc_id, how)
        if n not in inserts.setdefault(pos, []):
            inserts[pos].append(n)

    sentences = _sentences(text)
    covered: set[int] = set()
    checks = [(c, s.id) for c in spans or [] for s in (c.sources or []) if getattr(s, "id", None) in by_id]

    def span_score(item):
        c, doc_id = item
        return float(llm.rerank(_claim(text, c), [by_id[doc_id]["text"]], top_n=1).results[0].relevance_score)

    with ThreadPoolExecutor(max_workers=4) as pool:
        scores = list(pool.map(span_score, checks)) if verify else [1.0] * len(checks)
    keep: dict[int, list[str]] = {}
    for (c, doc_id), score in zip(checks, scores):
        if score >= SPAN_MIN:
            keep.setdefault(id(c), []).append(doc_id)

    for c in spans or []:
        ids = keep.get(id(c), [])
        if not ids:
            continue
        sent = next((i for i, (s, e) in enumerate(sentences) if s <= c.start < e), None)
        if sent is not None and _NOT_COVERED.search(text[sentences[sent][0]:sentences[sent][1]]):
            continue  # "the documents do not cover X" is not evidence for anything
        for doc_id in ids:
            add(doc_id, _word_end(text, c.end), "cohere-citation")
        if sent is not None:
            covered.add(sent)

    if verify and by_id:
        doc_ids = list(by_id)
        docs = [by_id[d]["text"] for d in doc_ids]
        todo = [i for i in range(len(sentences)) if i not in covered
                and not _NOT_COVERED.search(text[sentences[i][0]:sentences[i][1]])]

        def best(i: int):
            s, e = sentences[i]
            r = llm.rerank(text[s:e].strip(" -*"), docs, top_n=1).results[0]
            return i, doc_ids[r.index], float(r.relevance_score)

        with ThreadPoolExecutor(max_workers=4) as pool:
            for i, doc_id, score in pool.map(best, todo):
                if score >= VERIFY_MIN:
                    s, e = sentences[i]
                    body = text[s:e].rstrip()
                    end = s + len(body)
                    pos = end - 1 if body and body[-1] in ".!?" else end  # before the final full stop
                    add(doc_id, pos, "rerank-verified")

    for pos in sorted(inserts, reverse=True):
        text = text[:pos] + "".join(f"[{n}]" for n in sorted(inserts[pos])) + text[pos:]

    cites = []
    for doc_id, n in sorted(numbers.items(), key=lambda kv: kv[1]):
        h = by_id[doc_id]
        src = guidelines.SOURCE_BY_ID[h["source"]]
        cites.append({"marker": n, "source_id": h["source"], "source_title": src["title"], "source_chip": src["chip"],
                      "audience": src["audience"], "page": h["page"], "quote": h["text"],
                      "score": h["score"], "via": via[doc_id]})
    return text, cites


def strip_markers(text: str) -> str:
    return re.sub(r"\[\d+\]", "", text)
