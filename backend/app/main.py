"""
MI Watch backend (FastAPI).

Run from the backend folder:
    ../.venv/Scripts/python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
"""

from __future__ import annotations

import logging
import threading
import time
from contextlib import asynccontextmanager
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from . import config, copilot, explain, guidelines, llm, pathway, predictor, service

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("mi_watch")

# --------------------------------------------------------------------------- startup warm-up

WARM: dict = {"warm": False, "steps": {}, "error": None, "started_at": None, "seconds": None}


def _warm() -> None:
    """Build or load everything the demo needs, so the first request is instant."""
    WARM["started_at"] = time.time()
    steps = [
        ("guideline_index", lambda: guidelines.index()),
        ("pathway_excerpts", lambda: pathway.excerpts()),
        ("shah_extraction", lambda: service.get_extraction(config.PATIENT_ID)),
    ]
    for name, fn in steps:
        t = time.time()
        try:
            fn()
            WARM["steps"][name] = round(time.time() - t, 1)
        except Exception as e:  # noqa: BLE001 - reported in /health, the request path retries
            log.exception("warm-up step %s failed", name)
            WARM["steps"][name] = f"failed: {e}"
            WARM["error"] = str(e)
    WARM["warm"] = all(isinstance(v, float) for v in WARM["steps"].values())
    WARM["seconds"] = round(time.time() - WARM["started_at"], 1)
    log.info("warm-up done in %.1f s: %s", WARM["seconds"], WARM["steps"])
    # Best effort: the default explanations for the demo patient (opt-in, see config.WARM_EXPLAIN).
    for mode in ("clinician", "patient") if config.WARM_EXPLAIN else ():
        try:
            explain.explain(config.PATIENT_ID, mode, "en")
            WARM["steps"][f"explain_{mode}_en"] = "ready"
        except Exception as e:  # noqa: BLE001
            WARM["steps"][f"explain_{mode}_en"] = f"failed: {e}"


@asynccontextmanager
async def lifespan(_: FastAPI):
    threading.Thread(target=_warm, name="warm-up", daemon=True).start()
    yield


app = FastAPI(title="MI Watch API", version="0.2.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS, allow_origin_regex=config.CORS_ORIGIN_REGEX,
                   allow_methods=["*"], allow_headers=["*"])


@app.exception_handler(llm.CohereUnavailable)
async def cohere_unavailable(_: Request, exc: llm.CohereUnavailable):
    """The frontend falls back to cached or mock content on 503."""
    return JSONResponse(status_code=503, content={"detail": str(exc), "fallback": True})


def _check(patient_id: str) -> None:
    if not service.exists(patient_id):
        raise HTTPException(404, f"Unknown patient {patient_id!r}. Create one with POST /patients {{note}}.")


@app.get("/health")
def health():
    return {
        "ok": True,
        "warm": WARM["warm"],
        "warmup": {k: WARM[k] for k in ("steps", "seconds", "error")},
        "cohere_key": bool(config.COHERE_API_KEY),
        "models": llm.models(),
    }


# --------------------------------------------------------------------------- patients


class NoteBody(BaseModel):
    note: str = Field(min_length=40, max_length=config.MAX_NOTE_CHARS)


@app.post("/patients")
def create_patient(body: NoteBody):
    """Register a synthetic admission note and extract it with Cohere (cached by note text; 30-60 s when new)."""
    out = service.register(body.note)
    ext = service.get_extraction(out["id"])
    return {**out, "fields": len(ext["result"]["fields"]), "dropped": len(ext["dropped"]),
            "summary": service.patient_summary(out["id"])}


@app.get("/patients/{patient_id}/summary")
def patient_summary(patient_id: str):
    _check(patient_id)
    return service.patient_summary(patient_id)


@app.get("/patients/{patient_id}/extraction")
def get_extraction(patient_id: str, refresh: bool = False):
    """Cohere extraction with verified evidence offsets. Cached; ?refresh=true re-runs Cohere."""
    _check(patient_id)
    return service.get_extraction(patient_id, refresh=refresh)["result"]


class PredictBody(BaseModel):
    patient_id: str = config.PATIENT_ID
    fields: list[dict] | None = None  # clinician-confirmed extraction fields (optional)


@app.post("/predict")
def predict(body: PredictBody):
    """MIPredictor.predict() on the current record, or on the clinician-confirmed fields if given."""
    _check(body.patient_id)
    pid = body.patient_id
    record = service.confirm_fields(pid, body.fields) if body.fields else service.current_record(pid)
    return predictor.predict(record)


@app.get("/patients/{patient_id}/risk-timeline")
def risk_timeline(patient_id: str):
    _check(patient_id)
    return predictor.timeline(service.current_record(patient_id))


@app.get("/patients/{patient_id}/decision-lab")
def decision_lab(patient_id: str):
    _check(patient_id)
    return predictor.decision_lab(service.current_record(patient_id))


StSegment = Literal["Normal", "Depression", "Elevation"]


class WhatIfBody(BaseModel):
    patient_id: str = config.PATIENT_ID
    trop6h: float = Field(ge=0, le=100_000)
    stSegment: StSegment


@app.post("/whatif")
def what_if(body: WhatIfBody):
    """Re-runs the real model with a 6 h troponin and repeat-ECG ST segment added."""
    _check(body.patient_id)
    return predictor.what_if(service.current_record(body.patient_id), body.trop6h, body.stSegment)


# --------------------------------------------------------------------------- explanations


class Scenario(BaseModel):
    trop6h: float = Field(ge=0, le=100_000)
    stSegment: StSegment


class ExplainBody(BaseModel):
    patient_id: str = config.PATIENT_ID
    mode: Literal["patient", "clinician"]
    language: Literal["en", "hi", "pa", "fr"] = "en"
    scenario: Scenario | None = None


@app.post("/explain")
def explain_result(body: ExplainBody):
    """Grounded explanation of the model output (or a what-if scenario) for a clinician or the patient."""
    _check(body.patient_id)
    scenario = body.scenario.model_dump() if body.scenario else None
    return explain.explain(body.patient_id, body.mode, body.language, scenario)


# --------------------------------------------------------------------------- CCS guidelines


@app.get("/guidelines/sources")
def guideline_sources():
    """The four CCS documents in guidelines-ccms/, with audience and how much of each is indexed."""
    return guidelines.sources()


@app.get("/guidelines/search")
def guideline_search(q: str, k: int = 3):
    """Verbatim guideline passages for a question (embedding recall + Cohere rerank)."""
    if not q.strip():
        raise HTTPException(422, "q must not be empty")
    return guidelines.index().search(q, k=max(1, min(k, 10)))


@app.get("/pathway/ccs-acs/excerpts")
def pathway_excerpts():
    """Retrieved guideline quotes for each CCS pathway node (cached)."""
    return pathway.excerpts()


# --------------------------------------------------------------------------- copilot


class AskBody(BaseModel):
    patient_id: str = config.PATIENT_ID
    question: str = Field(min_length=1, max_length=500)


@app.get("/copilot/suggestions")
def copilot_suggestions():
    return copilot.SUGGESTIONS


@app.post("/copilot/ask")
def copilot_ask(body: AskBody):
    """Cohere chat grounded on the confirmed record, the model output and retrieved CCS passages."""
    _check(body.patient_id)
    pid = body.patient_id
    return copilot.ask(body.question.strip(), service.current_record(pid), service.display_name(pid).title(),
                       note=service.note(pid))
