"""
Patients for the demo. Each one is an admission note, its cached Cohere extraction and the current
record (the extracted record, replaced by the clinician-confirmed one after "Confirm & run model").

- "shah" is preloaded from data/mr_shah_note.txt (the challenge case).
- POST /patients registers any synthetic note. Its id is derived from the note text, so posting the
  same note again returns the same id and reuses the cached extraction.
- Extractions are cached in cache/extraction_<id>.json and reloaded on demand after a restart.
"""

from __future__ import annotations

import hashlib
import json
import re
import threading

from . import config, extraction, predictor

_registry_lock = threading.Lock()
_patients: dict[str, dict] = {}
_locks: dict[str, threading.Lock] = {}


class UnknownPatient(KeyError):
    pass


def _cache_file(pid: str):
    return config.CACHE_DIR / f"extraction_{pid}.json"


def note_id(note: str) -> str:
    return "p" + hashlib.sha256(note.strip().encode("utf-8")).hexdigest()[:10]


def _lock_for(pid: str) -> threading.Lock:
    with _registry_lock:
        return _locks.setdefault(pid, threading.Lock())


def _display_name(pid: str, note: str) -> str:
    if pid == config.PATIENT_ID:
        return "MR. SHAH"
    m = re.search(r"\b(Mr|Mrs|Ms|Miss|Mx)\.?\s+([A-Z][a-zA-Z'-]+)", note)
    return f"{m.group(1).upper()}. {m.group(2).upper()}" if m else "SYNTHETIC PATIENT"


def _load(pid: str) -> dict:
    """The patient's entry, creating it from the bundled note or the on-disk cache if needed."""
    with _registry_lock:
        if pid in _patients:
            return _patients[pid]
    if pid == config.PATIENT_ID:
        note = config.NOTE_PATH.read_text(encoding="utf-8")
    elif re.fullmatch(r"p[0-9a-f]{10}", pid) and _cache_file(pid).exists():
        note = json.loads(_cache_file(pid).read_text(encoding="utf-8"))["note"]
    else:
        raise UnknownPatient(pid)
    with _registry_lock:
        return _patients.setdefault(pid, {"id": pid, "note": note, "name": _display_name(pid, note)})


def exists(pid: str) -> bool:
    try:
        _load(pid)
        return True
    except UnknownPatient:
        return False


def register(note: str) -> dict:
    """Register a synthetic note and extract it (cached by note text). Returns {id, created}."""
    note = note.strip()
    pid = note_id(note)
    with _registry_lock:
        created = pid not in _patients and not _cache_file(pid).exists()
        _patients.setdefault(pid, {"id": pid, "note": note, "name": _display_name(pid, note)})
    get_extraction(pid)
    return {"id": pid, "created": created}


def note(pid: str) -> str:
    return _load(pid)["note"]


def get_extraction(pid: str, refresh: bool = False) -> dict:
    """Cohere extraction, cached on disk; refresh=True re-runs it (30-60 s)."""
    entry = _load(pid)
    with _lock_for(pid):
        if not refresh and "extraction" in entry:
            return entry["extraction"]
        text = entry["note"]
        raw = None
        path = _cache_file(pid)
        if not refresh and path.exists():
            cached = json.loads(path.read_text(encoding="utf-8"))
            if cached.get("note") == text:  # re-extract if the note changed
                raw = cached["raw"]
        if raw is None:
            from . import llm  # the active chat model is recorded with the cache

            raw = extraction.run_llm(text)
            config.CACHE_DIR.mkdir(exist_ok=True)
            path.write_text(json.dumps({"note": text, "model": llm.ACTIVE["chat"], "raw": raw}, indent=1,
                                       ensure_ascii=False), encoding="utf-8")
        built = extraction.build(text, raw)
        entry["extraction"] = built
        if refresh or "record" not in entry:
            entry["record"] = built["record"]
        return built


def is_warm(pid: str) -> bool:
    with _registry_lock:
        return "extraction" in _patients.get(pid, {})


def current_record(pid: str) -> dict:
    get_extraction(pid)
    return _load(pid)["record"]


def confirm_fields(pid: str, fields: list[dict]) -> dict:
    """Clinician-confirmed fields become the record every later prediction uses."""
    base = get_extraction(pid)["record"]
    rec = extraction.record_from_fields(fields, base)
    with _lock_for(pid):
        _load(pid)["record"] = rec
    return rec


def display_name(pid: str) -> str:
    return _load(pid)["name"]


def atypical_flag(rec: dict) -> dict | None:
    reasons = rec.get("admission_reasons") or []
    chest = "Chest discomfort" in reasons
    equivalents = [r for r in reasons if r in ("Shortness of breath", "Sweating", "Nausea", "Lightheadedness")]
    if chest or not equivalents:
        return None
    history = [c for c in rec.get("comorbidities") or [] if c in ("Diabetes", "Chronic kidney disease")]
    return {
        "label": "Atypical MI pattern: no chest pain",
        "detail": (f"{', '.join(equivalents).lower().capitalize()} without chest pain"
                   + (f", in a patient with {' and '.join(h.lower() for h in history)}." if history else ".")),
        "symptoms": equivalents,
        "history": history,
    }


def patient_summary(pid: str) -> dict:
    rec = current_record(pid)
    trop = predictor.troponin_series(rec)
    events = []
    if trop:
        events.append({"hour": 0, "label": "0 h", "detail": f"Triage, ECG, first hs-troponin I: {trop[0]:g} ng/L", "status": "done"})
    if len(trop) >= 2:
        events.append({"hour": 3, "label": "3 h", "detail": f"Repeat hs-troponin I: {trop[-1]:g} ng/L", "status": "done"})
    events.append({"hour": 6, "label": "6 h", "detail": "Repeat hs-troponin I and ECG: pending", "status": "pending"})
    return {
        "id": pid, "displayName": display_name(pid), "age": int(rec["age"]) if rec.get("age") else 0,
        "sex": rec.get("sex") or "M", "hoursSinceArrival": 3 if len(trop) >= 2 else 0, "windowHours": 6,
        "atypicalFlag": atypical_flag(rec), "events": events,
    }
