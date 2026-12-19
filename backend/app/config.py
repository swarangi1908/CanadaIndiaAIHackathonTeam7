"""Paths, model names and settings. The Cohere key is read from backend/.env (never committed)."""

import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
WORKSPACE_DIR = BACKEND_DIR.parent
DATA_DIR = BACKEND_DIR / "data"
CACHE_DIR = BACKEND_DIR / "cache"
GUIDELINES_DIR = WORKSPACE_DIR / "guidelines-ccms"

load_dotenv(BACKEND_DIR / ".env")

COHERE_API_KEY = os.getenv("COHERE_API_KEY", "")

# Cohere models: the hackathon models by default, overridable in .env. If a model is unknown to
# the API, llm.py logs it and falls back to the previous generation (all confirmed for this key).
CHAT_MODEL = os.getenv("COHERE_CHAT_MODEL", "command-a-plus-05-2026")
EMBED_MODEL = os.getenv("COHERE_EMBED_MODEL", "embed-v5.0-pro")
RERANK_MODEL = os.getenv("COHERE_RERANK_MODEL", "rerank-v5.0-pro")
TRANSLATE_MODEL = os.getenv("COHERE_TRANSLATE_MODEL", "command-a-translate-08-2025")

FALLBACK_MODELS = {
    "chat": "command-a-03-2025",
    "embed": "embed-v4.0",
    "rerank": "rerank-v3.5",
    "translate": "command-a-03-2025",
}

# Every Cohere call: 20 s timeout, 2 retries (exponential backoff, longer on 429).
COHERE_TIMEOUT_S = float(os.getenv("COHERE_TIMEOUT_S", "20"))
COHERE_RETRIES = int(os.getenv("COHERE_RETRIES", "2"))
# Client-side rate limit (calls per rolling minute, all endpoints together). 0 = no limit. A Cohere
# trial key allows 10 calls a minute; set COHERE_CALLS_PER_MIN=9 in .env so calls queue instead of
# failing with 429.
COHERE_CALLS_PER_MIN = int(os.getenv("COHERE_CALLS_PER_MIN", "0"))
# Pre-generate the demo patient's /explain answers at startup (about 20 Cohere calls). Off by
# default: only the MUI redesign uses /explain, and the calls eat into trial-key limits.
WARM_EXPLAIN = os.getenv("WARM_EXPLAIN", "0") == "1"
# Exception: extracting a whole admission note into ~30 cited fields takes 30-60 s.
EXTRACTION_TIMEOUT_S = float(os.getenv("EXTRACTION_TIMEOUT_S", "120"))

# command-a-plus always thinks; unbounded thinking made extraction take 25-145 s. A 2048-token
# budget reproduced Mr. Shah's validated extraction exactly in ~24 s.
EXTRACTION_THINKING_BUDGET = int(os.getenv("EXTRACTION_THINKING_BUDGET", "2048"))

MAX_NOTE_CHARS = 20_000

# The exported models and predictor live in the workspace root and are used read-only.
FULL_MODEL_PATH = WORKSPACE_DIR / "mi_model_export.json"
NOTROP_MODEL_PATH = WORKSPACE_DIR / "mi_model_notrop_export.json"

# The Vite dev server: 5173 by default, but Vite moves to 5174, 5175, ... when the port is busy, so
# any port on this machine is allowed. CORS_ORIGINS adds other exact origins.
CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
CORS_ORIGIN_REGEX = os.getenv("CORS_ORIGIN_REGEX", r"http://(localhost|127\.0\.0\.1|\[::1\]):\d+")

PATIENT_ID = "shah"
NOTE_PATH = DATA_DIR / "mr_shah_note.txt"
